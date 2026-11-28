// spanlift status: one compact summary of every experiment the bridge is judging.

import { parseArgs } from 'node:util';
import { colorEnabled, palette, fit, wrapChunks, bar, sparkline, squeeze, fmt, ms, hms } from './term.js';
import { DECISION, story, shoppers, timeEvent, checkName } from './story.js';
import { baseUrl, getAllStates } from './http.js';

export function toneOf(c, decision) {
  const tone = DECISION[decision]?.tone;
  return tone === 'bad' ? c.red : tone === 'good' ? c.green : tone === 'wait' ? c.yellow : c.gray;
}

const variantColor = (c, v) => (v === 'control' ? c.control : c.variant);

/** Highlights `emph` inside `text` with `paint`. */
export function emphasize(text, emph, paint) {
  if (!emph) return text;
  const i = text.indexOf(emph);
  return i < 0 ? text : text.slice(0, i) + paint(emph) + text.slice(i + emph.length);
}

/** The lines for one experiment. Shared with `watch`. */
export function experimentBlock(s, { c, columns = 80, compact = false }) {
  const st = story(s);
  const D = DECISION[st.decision];
  const paint = toneOf(c, st.decision);
  const name = s.gate?.experiment?.name || (s.experiments || []).find((e) => e.flag === s.flag)?.name || s.flag;
  const out = [];
  const badge = paint(c.bold(`${D.icon} ${D.word}`));
  const right = c.gray(s.flag || '');
  const room = Math.max(10, columns - 2 - 11 - (s.flag || '').length - 3);
  out.push(`  ${fit(badge, 10)} ${fit(c.bold(name), room)} ${right}`);
  const pad = '    ';
  for (const l of wrapChunks(st.headline.split(' '), columns - 1, pad, ' ')) out.push(emphasize(l, st.emph, (x) => paint(c.bold(x))));
  for (const l of wrapChunks(st.detail.split(' '), columns - 1, pad, ' ')) out.push(c.gray(l));
  if (compact) return out;
  out.push('');

  // Shoppers per group, as bars on one scale.
  const sh = shoppers(s, s.flag);
  const top = Math.max(1, ...sh.groups.map(([, n]) => n));
  const nW = Math.max(...sh.groups.map(([, n]) => fmt(n).length), 1);
  const barW = Math.max(8, Math.min(30, columns - 34));
  sh.groups.forEach(([v, n], i) => {
    const label = i === 0 ? (sh.source === 'flagsmith' ? 'shoppers' : 'seen live') : '';
    out.push(`${pad}${fit(label, 10)} ${fit(variantColor(c, v)(v), 8)} ${fit(fmt(n), nW, 'right')}  ${variantColor(c, v)(bar(n, top, barW))}`);
  });

  // How each group's times spread (shared bins, so the shapes compare).
  const ev = timeEvent(s, s.flag);
  const live = s.flags?.[s.flag] || {};
  const rows = sh.groups.map(([v]) => [v, live[v]?.metrics?.[ev]]).filter(([, m]) => m?.hist?.counts?.length);
  if (rows.length) {
    const sparkW = Math.max(10, Math.min(30, columns - 40));
    const shares = rows.map(([, m]) => squeeze(m.hist.counts, sparkW).map((x) => x / (m.hist.total || 1)));
    const maxShare = Math.max(...shares.flat());
    rows.forEach(([v, m], i) => {
      const label = i === 0 ? 'time' : '';
      out.push(`${pad}${fit(label, 10)} ${fit(variantColor(c, v)(v), 8)} ${variantColor(c, v)(sparkline(shares[i], maxShare))}  ${c.gray('typical')} ${ms(m.p50)}`);
    });
    out.push(`${pad}${' '.repeat(11)}${c.gray(`${' '.repeat(9)}fast ${'─'.repeat(Math.max(1, sparkW - 10))} slow`)}`);
  }

  // Every rule the gate checks, as chips.
  const chips = (s.gate?.checks || []).map((x) => {
    const i = { pass: c.green('✔'), fail: c.red('✘'), wait: c.yellow('…') }[x.status] || ' ';
    return `${i} ${checkName(x, s.gate)}`;
  });
  if (s.health?.status) chips.push(`${s.health.status === 'healthy' ? c.green('●') : c.red('●')} Flagsmith health: ${s.health.status}`);
  if (chips.length) {
    const lines = wrapChunks(chips, columns - 1, `${pad}${' '.repeat(11)}`);
    lines[0] = `${pad}${fit('rules', 10)} ${lines[0].trimStart()}`;
    out.push(...lines);
  }

  // The last person who asked, and what the gate did.
  const last = (s.gateLog || []).at(-1);
  if (last) {
    const what = last.choice === 'variant' ? `ship ${s.gate?.variant || 'v2'}` : 'keep control';
    const outcome = last.outcome === 'refused' ? c.red('refused') : c.green(last.outcome.replace('_', ' '));
    out.push(`${pad}${fit('last ask', 10)} ${c.gray(hms(Date.parse(last.at)))}  ${last.approver} asked to ${what} → ${outcome}`);
  }
  return out;
}

export function footer(s, { c, columns = 80 }) {
  const k = s?.sink || {};
  const dot = c.gray(' · ');
  const lines = [
    ...wrapChunks([`Flagsmith accepted ${c.bold(fmt(k.accepted || 0))} events`, `${fmt(k.rejected || 0)} rejected`, `${fmt(k.queued || 0)} queued`], columns - 1, '  ', dot),
    ...wrapChunks([`${fmt(s?.spans || 0)} spans read`, `${c.bold(fmt(s?.trackingLinesAdded ?? 0))} lines of tracking code added`], columns - 1, '  ', dot),
  ];
  if (k.queued > 0 && k.lastError) lines.push(`  ${c.yellow(`Flagsmith unreachable: ${k.lastError}; ${fmt(k.queued)} events kept to retry`)}`);
  return lines;
}

/** The whole `status` screen as a string. */
export function renderStatus(states, { url, c, columns = 80, now = Date.now() }) {
  const cols = Math.max(50, Math.min(columns, 100));
  const out = ['', `  ${c.bold(c.brand('SPANLIFT'))}  ${c.gray(`status · ${url} · ${hms(now)}`)}`, ''];
  for (const s of states) out.push(...experimentBlock(s, { c, columns: cols }), '');
  out.push(...footer(states[0], { c, columns: cols }), '');
  return `${out.join('\n')}\n`;
}

export async function runStatus(argv, { env = process.env, stdout = process.stdout } = {}) {
  const { values } = parseArgs({
    args: argv, strict: true, allowPositionals: false,
    options: { url: { type: 'string' }, flag: { type: 'string' }, json: { type: 'boolean' } },
  });
  const base = baseUrl(values.url, env);
  const states = await getAllStates(base, values.flag);
  if (values.json) {
    const first = states[0] || {};
    stdout.write(`${JSON.stringify({
      url: base,
      at: new Date().toISOString(),
      sink: first.sink,
      spans: first.spans,
      trackingLinesAdded: first.trackingLinesAdded,
      experiments: states.map((s) => {
        const st = story(s);
        return {
          flag: s.flag,
          name: s.gate?.experiment?.name || s.flag,
          decision: s.gate?.decision ?? null,
          headline: st.headline,
          detail: st.detail,
          shoppers: Object.fromEntries(shoppers(s, s.flag).groups),
          checks: s.gate?.checks || [],
          health: s.health || null,
        };
      }),
    }, null, 2)}\n`);
    return 0;
  }
  const c = palette(colorEnabled(stdout, env));
  stdout.write(renderStatus(states, { url: base, c, columns: stdout.columns || 80 }));
  return 0;
}
