// Terminal helpers for the spanlift CLI: colour (only on a TTY, never with NO_COLOR),
// unicode bars and sparklines, number formatting and duration parsing. No dependencies.

/** Colour on when stdout is a terminal; NO_COLOR (any non-empty value) always turns it off. */
export function colorEnabled(stream = process.stdout, env = process.env) {
  if (env.NO_COLOR != null && env.NO_COLOR !== '') return false;
  if (env.FORCE_COLOR != null && !['', '0', 'false'].includes(env.FORCE_COLOR)) return true;
  return Boolean(stream?.isTTY) && env.TERM !== 'dumb';
}

const SGR = {
  bold: [1, 22], dim: [2, 22], italic: [3, 23], underline: [4, 24], inverse: [7, 27],
  red: [31, 39], green: [32, 39], yellow: [33, 39], gray: [90, 39],
  // 256-colour accents: warm brand orange, a neutral for the current variant, pink for the new one.
  brand: ['38;5;215', 39], control: ['38;5;252', 39], variant: ['38;5;141', 39],
  bgRed: ['48;5;124', 49], bgGreen: ['48;5;28', 49], bgYellow: ['48;5;136', 49], bgGray: ['48;5;240', 49],
};

/** Returns a palette of colour functions; each is the identity when colour is off. */
export function palette(on) {
  const c = {};
  for (const [name, [open, close]] of Object.entries(SGR)) {
    c[name] = on ? (s) => `\x1b[${open}m${s}\x1b[${close}m` : (s) => String(s);
  }
  c.on = on;
  return c;
}

const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;
export const strip = (s) => String(s).replace(ANSI, '');
export const width = (s) => [...strip(s)].length;

/** Pads (or truncates with an ellipsis) a possibly-coloured string to `n` visible columns. */
export function fit(s, n, align = 'left') {
  const w = width(s);
  if (w === n) return s;
  if (w < n) return align === 'right' ? ' '.repeat(n - w) + s : s + ' '.repeat(n - w);
  // Truncate while keeping escape sequences intact.
  let out = '', seen = 0;
  for (const part of String(s).split(/(\x1b\[[0-9;?]*[A-Za-z])/)) {
    if (part.startsWith('\x1b[')) { out += part; continue; }
    for (const ch of part) {
      if (seen >= n - 1) break;
      out += ch; seen++;
    }
  }
  return `${out}…${/\x1b\[/.test(s) ? '\x1b[0m' : ''}`;
}

/** Word-wraps plain chunks joined by `sep` into lines no wider than `max`. */
export function wrapChunks(chunks, max, indent = '', sep = '   ') {
  const lines = [];
  let line = '';
  for (const chunk of chunks) {
    const next = line ? `${line}${sep}${chunk}` : chunk;
    if (line && width(indent + next) > max) { lines.push(indent + line); line = chunk; } else line = next;
  }
  if (line) lines.push(indent + line);
  return lines;
}

const EIGHTHS = ['', '▏', '▎', '▍', '▌', '▋', '▊', '▉'];
/** A horizontal bar of `cells` columns, with eighth-block precision. */
export function bar(value, max, cells) {
  if (!(max > 0) || !(value > 0)) return '';
  const units = Math.max(1, Math.round(Math.min(1, value / max) * cells * 8));
  return '█'.repeat(Math.floor(units / 8)) + EIGHTHS[units % 8];
}

const TICKS = '▁▂▃▄▅▆▇█';
/**
 * Sparkline of `values` scaled to `max` (defaults to the largest value). Square-root
 * scaling keeps a long tail visible next to a tall peak.
 */
export function sparkline(values, max = Math.max(...values)) {
  if (!values.length) return '';
  return values.map((v) => {
    if (!(max > 0) || !(v > 0)) return TICKS[0];
    return TICKS[Math.min(TICKS.length - 1, Math.round(Math.sqrt(v / max) * (TICKS.length - 1)))];
  }).join('');
}

/** Collapses `values` into `n` buckets by summing neighbours (for narrow terminals). */
export function squeeze(values, n) {
  if (values.length <= n) return values;
  const out = new Array(n).fill(0);
  values.forEach((v, i) => { out[Math.min(n - 1, Math.floor((i * n) / values.length))] += v; });
  return out;
}

export const fmt = (n, d = 0) => (n == null || Number.isNaN(Number(n))
  ? '—'
  : Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d }));
export const ms = (v) => (v == null ? '—' : v >= 1000 ? `${fmt(v / 1000, 1)} s` : `${fmt(v)} ms`);
export const pct = (p) => (p == null ? '—' : p > 0.999 ? 'over 99.9%' : p < 0.001 ? 'under 0.1%' : `${fmt(p * 100, p > 0.99 || p < 0.01 ? 1 : 0)}%`);
export const signed = (x, d = 1) => (x == null ? '—' : `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmt(Math.abs(x) * 100, d)}%`);
export const hms = (t) => new Date(t).toLocaleTimeString('en-GB', { hour12: false });

/** "30m", "90s", "1h", "500ms", "2m30s" or a bare number of seconds -> milliseconds. */
export function parseDuration(text) {
  const s = String(text ?? '').trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s) * 1000);
  const re = /(\d+(?:\.\d+)?)(ms|s|m|h)/gy;
  let total = 0, m, end = 0;
  while ((m = re.exec(s))) {
    total += Number(m[1]) * { ms: 1, s: 1000, m: 60_000, h: 3_600_000 }[m[2]];
    end = re.lastIndex;
  }
  if (!s || end !== s.length) throw Object.assign(new Error(`not a duration: "${text}" (try 30s, 5m or 1h)`), { usage: true });
  return Math.round(total);
}

export function humanDuration(msTotal) {
  const s = Math.round(msTotal / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}
