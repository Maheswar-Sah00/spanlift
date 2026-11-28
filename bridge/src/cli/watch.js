// spanlift watch: the gate line plus a rolling log of checkouts (or AI answers), live
// from the bridge's /api/stream. Full-screen on a terminal; plain appended lines when piped.

import { parseArgs } from 'node:util';
import { colorEnabled, palette, fit, bar, fmt, ms, hms, humanDuration } from './term.js';
import { DECISION, story, timeEvent } from './story.js';
import { experimentBlock, toneOf, emphasize } from './status.js';
import { baseUrl, streamStates } from './http.js';

const sleep = (ms_) => new Promise((r) => setTimeout(r, ms_));

function nouns(event) {
  if (/checkout|order/i.test(event || '')) return ['checkout', 'checkouts'];
  if (/answer|assistant|chat|gen_ai/i.test(event || '')) return ['answer', 'answers'];
  return ['request', 'requests'];
}

export class WatchView {
  constructor({ c, flag, event, url = "", columns = 80, rows = 24 }) {
    Object.assign(this, { c, flag, event, url, columns, rows });
    this.state = null;
    this.seen = new Set();
    this.queue = [];
    this.log = [];
    this.counts = { total: 0, fast: 0, slow: 0, failed: 0 };
    this.arrivals = [];
    this.startedAt = Date.now();
    this.connection = 'connecting';
    this.lastGateLine = null;
  }

  classify(o) {
    if (o.status === 'error') return 'failed';
    const base = this.state?.flags?.[this.flag]?.control?.metrics?.[this.event]?.p50;
    if (!base || o.value == null) return 'fast';
    return o.value > base * 1.5 ? 'slow' : 'fast';
  }

  /** Takes one /api/stream message; returns the rows that are new since the last one. */
  ingest(s) {
    const first = !this.state;
    this.state = s;
    this.flag = s.flag || this.flag;
    this.event = this.event || timeEvent(s, this.flag);
    this.connection = 'live';
    const fresh = [];
    for (const o of s.feed || []) {
      if (o.type !== 'metric' || o.flag !== this.flag) continue;
      if (this.event ? o.event !== this.event : false) continue;
      const key = `${o.traceId}|${o.event}|${o.at}`;
      if (this.seen.has(key)) continue;
      this.seen.add(key);
      fresh.push({ ...o, speed: this.classify(o) });
    }
    if (this.seen.size > 5000) this.seen = new Set([...this.seen].slice(-1000));
    fresh.sort((a, b) => (a.at || 0) - (b.at || 0));
    // On connect, show the most recent few straight away (history, not counted); after that, all new ones.
    return { rows: first ? fresh.slice(-6) : fresh, first };
  }

  count(r) {
    this.counts.total++;
    this.counts[r.speed]++;
    this.arrivals.push(Date.now());
    if (this.arrivals.length > 600) this.arrivals.splice(0, 300);
  }

  /** One log line. */
  row(o) {
    const { c } = this;
    const v = o.variant === 'control' ? c.control : c.variant;
    const base = this.state?.flags?.[this.flag]?.control?.metrics?.[this.event]?.p50;
    const barW = Math.max(6, Math.min(24, this.columns - 52));
    const paint = { fast: c.green, slow: c.yellow, failed: c.red }[o.speed];
    const val = o.speed === 'failed' ? 'failed' : ms(o.value);
    let viz;
    if (o.speed === 'failed') viz = c.red('✘');
    else {
      // Log scale from a quarter of a typical control time to 25x it: 1.5x slower is visible, 50x still fits.
      const lo = (base || o.value || 1) / 4, decades = 2;
      const pos = Math.log10(Math.max(o.value, lo) / lo) / decades;
      viz = bar(Math.min(1, pos) || 0.01, 1, barW) + (pos > 1 ? '▸' : '');
    }
    return `  ${c.gray(hms(o.at || Date.now()))}  ${fit(v(o.variant), 8)}  ${fit(paint(val), 8, 'right')}  ${fit(paint(viz), barW + 1)}  ${fit(paint(o.speed), 6)}  ${c.gray('→ event sent')}`;
  }

  gateLines() {
    if (!this.state) return [`  ${this.c.gray('Connecting…')}`];
    return experimentBlock(this.state, { c: this.c, columns: Math.max(50, this.columns), compact: true });
  }

  /** A one-line gate summary, for piped output. */
  gateLine() {
    const st = story(this.state);
    const paint = toneOf(this.c, st.decision);
    return `  ${paint(this.c.bold(DECISION[st.decision].word))}  ${emphasize(st.headline, st.emph, (x) => paint(x))}`;
  }

  perMinute() {
    const cutoff = Date.now() - 60_000;
    const recent = this.arrivals.filter((t) => t >= cutoff).length;
    const span = Math.min(60_000, Date.now() - this.startedAt);
    return span < 5000 ? null : Math.round((recent * 60_000) / span);
  }

  footerLines() {
    const { c } = this;
    const [one, many] = nouns(this.event);
    const live = this.state?.flags?.[this.flag] || {};
    const groups = Object.entries(live).sort(([a], [b]) => (a === 'control' ? -1 : b === 'control' ? 1 : 0))
      .map(([v, b]) => `${(v === 'control' ? c.control : c.variant)(v)} ${fmt(b.exposures || 0)}`).join('  ');
    const rate = this.perMinute();
    const k = this.counts;
    const l1 = `  ${c.bold(fmt(k.total))} ${k.total === 1 ? one : many} while watching  ${c.green(`${fmt(k.fast)} fast`)}  ${c.yellow(`${fmt(k.slow)} slow`)}  ${c.red(`${fmt(k.failed)} failed`)}${rate != null ? c.gray(`  · ${fmt(rate)}/min`) : ''}`;
    const l2 = `  ${c.gray('shoppers seen live')}  ${groups || '—'}   ${c.gray('Flagsmith accepted')} ${c.bold(fmt(this.state?.sink?.accepted || 0))} ${c.gray('events')}`;
    const status = this.connection === 'live' ? c.gray('Ctrl-C to exit') : c.yellow(`${this.connection}…  Ctrl-C to exit`);
    return [l1, l2, `  ${status}`];
  }

  /** The full screen, exactly `rows` lines (TTY mode). */
  screen(now = Date.now()) {
    const { c } = this;
    const w = Math.max(50, this.columns);
    const rule = c.gray(`  ${'─'.repeat(Math.min(w - 4, 96))}`);
    const title = `  ${c.bold(c.brand('SPANLIFT'))}  ${c.gray(`watch · ${this.url || this.flag || ''}`)}`;
    const head = [fitLine(title, hms(now), w, c), rule, ...this.gateLines(), rule];
    head.push(c.gray(`  ${fit('TIME', 8)}  ${fit('GROUP', 8)}  ${fit('TOOK', 8, 'right')}  ${this.event ? `${this.event} → Flagsmith event` : nouns(this.event)[1]}`));
    const foot = [rule, ...this.footerLines()];
    const room = Math.max(1, this.rows - head.length - foot.length);
    const body = this.log.length
      ? this.log.slice(-room).map((o) => this.row(o))
      : [`  ${c.gray(`Waiting for the next ${nouns(this.event)[0]}…`)}`];
    while (body.length < room) body.push('');
    return [...head, ...body, ...foot].slice(0, this.rows).map((l) => fit(l, w - 1));
  }
}

function fitLine(left, right, w, c) {
  const space = w - 1 - [...left.replace(/\x1b\[[0-9;]*m/g, '')].length - right.length;
  return `${left}${' '.repeat(Math.max(1, space))}${c.gray(right)}`;
}

export async function runWatch(argv, { env = process.env, stdout = process.stdout, stderr = process.stderr } = {}) {
  const { values } = parseArgs({
    args: argv, strict: true, allowPositionals: false,
    options: { url: { type: 'string' }, flag: { type: 'string' }, event: { type: 'string' } },
  });
  const base = baseUrl(values.url, env);
  const tty = Boolean(stdout.isTTY);
  const c = palette(colorEnabled(stdout, env));
  const view = new WatchView({ c, flag: values.flag, event: values.event, url: base, columns: stdout.columns || 80, rows: stdout.rows || 24 });
  const controller = new AbortController();
  let stopped = false, opened = false, dirty = true, onAltScreen = false;
  const timers = [];

  // Leave the alternate screen exactly once: a second "?1049l" would move the cursor back over the summary.
  const restore = () => { if (onAltScreen) { onAltScreen = false; stdout.write('\x1b[?25h\x1b[?1049l'); } };
  const draw = () => {
    if (!tty || !opened || !dirty) return;
    dirty = false;
    stdout.write(`\x1b[H${view.screen().map((l) => `${l}\x1b[K`).join('\n')}\x1b[J`);
  };

  const onOpen = () => {
    if (!opened && tty) {
      stdout.write('\x1b[?1049h\x1b[?25l');
      onAltScreen = true;
      process.once('exit', restore);
    }
    if (!tty && opened) stdout.write(`  ${c.gray('reconnected')}\n`);
    opened = true;
  };
  const onState = (s) => {
    const { rows, first } = view.ingest(s);
    if (tty) {
      if (first) view.log.push(...rows); else view.queue.push(...rows);
      dirty = true;
      if (first) draw();
      return;
    }
    if (first) stdout.write(`\n  ${c.bold(c.brand('SPANLIFT'))}  ${c.gray(`watch · ${view.state?.gate?.experiment?.name || view.flag} · ${base}`)}\n`);
    const line = view.gateLine();
    if (line !== view.lastGateLine) { stdout.write(`${line}\n`); view.lastGateLine = line; }
    for (const r of rows) {
      if (!first) view.count(r);
      stdout.write(`${view.row(r)}\n`);
    }
  };

  if (tty) {
    // Drip queued rows in one at a time so a burst reads like a stream, not a jump.
    timers.push(setInterval(() => {
      if (!view.queue.length) return;
      const n = view.queue.length > 8 ? Math.ceil(view.queue.length / 8) : 1;
      for (const r of view.queue.splice(0, n)) { view.log.push(r); view.count(r); }
      if (view.log.length > 500) view.log.splice(0, view.log.length - 500);
      dirty = true;
      draw();
    }, 140));
    timers.push(setInterval(() => { dirty = true; draw(); }, 1000));
    stdout.on('resize', () => { view.columns = stdout.columns; view.rows = stdout.rows; dirty = true; draw(); });
  }

  return new Promise((resolve, reject) => {
    const stop = () => {
      if (stopped) return;
      stopped = true;
      controller.abort();
      for (const t of timers) clearInterval(t);
      restore();
      const k = view.counts;
      const [one, many] = nouns(view.event);
      const st = view.state ? story(view.state) : null;
      stdout.write(`${tty ? '' : '\n'}  Watched ${humanDuration(Date.now() - view.startedAt)}: ${fmt(k.total)} ${k.total === 1 ? one : many} (${fmt(k.slow)} slow, ${fmt(k.failed)} failed).${st ? ` Gate: ${DECISION[st.decision].word}.` : ''}\n`);
      resolve(0);
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);

    (async () => {
      while (!stopped) {
        try {
          await streamStates(base, values.flag, { signal: controller.signal, onState, onOpen });
        } catch (err) {
          if (!opened) { stopped = true; for (const t of timers) clearInterval(t); return reject(err); }
        }
        if (stopped) return;
        view.connection = 'reconnecting';
        dirty = true;
        if (!tty) stderr.write(`  ${c.yellow('connection lost, reconnecting…')}\n`);
        draw();
        await sleep(2000);
      }
    })();
  });
}
