// Plain-English reading of a gate verdict, shared by `status`, `watch` and the gate summary.
// Mirrors the wording of the Spanlift console so the terminal and the page agree.

import { fmt, pct, signed } from './term.js';

export const DECISION = {
  refuse: { word: 'BLOCKED', tone: 'bad', icon: '✘' },
  ship: { word: 'CLEARED', tone: 'good', icon: '✔' },
  wait: { word: 'WAITING', tone: 'wait', icon: '…' },
  done: { word: 'DECIDED', tone: 'done', icon: '●' },
  error: { word: 'OFFLINE', tone: 'wait', icon: '!' },
  none: { word: 'NO GATE', tone: 'done', icon: '○' },
};

export const isTime = (m) => /latency|time|duration|\(ms\)/i.test(m?.name || '');
export const plainName = (m) => String(m?.name || 'metric').replace(/\s*\(.*?\)/g, '').replace(/\blatency\b/i, 'time').trim();
const num = (mag) => (mag < 10 ? fmt(mag, 1) : fmt(mag));

/** "67% slower", "4.7% higher", "no change". */
export function change(m, lift) {
  if (lift == null) return null;
  const mag = Math.abs(lift) * 100;
  if (mag < 0.05) return 'no change';
  const up = lift > 0;
  return `${num(mag)}% ${isTime(m) ? (up ? 'slower' : 'faster') : up ? 'higher' : 'lower'}`;
}

const be = (name) => (/s$/i.test(name) ? 'are' : 'is');
export const primaryOf = (g) => (g?.metrics || []).find((m) => m.role === 'primary');

/** Short chip name for a gate check. */
export function checkName(c, g) {
  if (c.id === 'evidence') return 'evidence';
  if (c.id === 'srm') return '50/50 split';
  if (c.id === 'fresh') return 'fresh results';
  if (c.id === 'experiment' || c.id === 'results') return 'results';
  const m = (g?.metrics || []).find((x) => x.id === c.metric);
  const name = m ? plainName(m).toLowerCase() : c.id;
  return c.id === 'primary' ? `${name} (goal)` : name;
}

/** Shoppers per group as Flagsmith counted them, else as the bridge saw them live. */
export function shoppers(state, flag) {
  const g = state?.gate;
  const p = primaryOf(g);
  if (p) {
    const variant = g.variant || 'v2';
    return { source: 'flagsmith', groups: [['control', p.n.control || 0], [variant, p.n[variant] || 0]] };
  }
  const live = state?.flags?.[flag] || {};
  const names = Object.keys(live).sort((a, b) => (a === 'control' ? -1 : b === 'control' ? 1 : a.localeCompare(b)));
  return { source: 'live', groups: names.map((v) => [v, live[v].exposures || 0]) };
}

/** The latency-like event the bridge tracks for a flag (the one with a histogram and a time-ish name). */
export function timeEvent(state, flag) {
  const variants = Object.values(state?.flags?.[flag] || {});
  const events = [...new Set(variants.flatMap((v) => Object.keys(v.metrics || {})))];
  const withHist = events.filter((e) => variants.some((v) => v.metrics?.[e]?.hist));
  return withHist.find((e) => /latency|duration|_ms$|time/i.test(e)) || events.find((e) => /latency|duration|_ms$|time/i.test(e)) || null;
}

/**
 * { decision, headline, detail, emph? } for one experiment's state from /api/state.
 * `decision` is one of the DECISION keys; `emph` is the phrase in the headline worth highlighting.
 */
export function story(state) {
  const g = state?.gate;
  if (!g) return { decision: 'none', headline: 'The gate is not connected to Flagsmith on this bridge.', detail: 'Set FLAGSMITH_ADMIN_TOKEN on the bridge to judge this experiment.' };
  if (g.decision === 'error') return { decision: 'error', headline: 'Can’t reach Flagsmith right now.', detail: `The bridge retries every 15 seconds. (${g.error || 'unknown error'})` };
  const variant = g.variant || 'v2';
  const p = primaryOf(g);
  const total = p ? (p.n.control || 0) + (p.n[variant] || 0) : null;
  if (g.decision === 'done') {
    const last = (state.gateLog || []).filter((e) => e.outcome === 'rolled_out').at(-1);
    const who = last ? (last.choice === 'variant' ? variant : 'control') : null;
    return {
      decision: 'done',
      headline: who ? `Decided: everyone now gets ${who}.` : 'This experiment is finished.',
      detail: last ? `${last.approver} decided; ${last.verification?.matching ?? '?'} of ${last.verification?.samples ?? '?'} fresh identities verified.` : 'The decision is recorded in Flagsmith.',
    };
  }
  if (!g.experiment) return { decision: 'wait', headline: 'No experiment is running for this flag.', detail: 'Start one in Flagsmith; the bridge picks it up within 15 seconds.' };
  const fail = (g.checks || []).find((c) => c.status === 'fail');
  if (g.decision === 'refuse' && fail) {
    if (fail.id === 'srm') {
      return { decision: 'refuse', headline: `The traffic split is broken, so ${variant} is blocked.`, detail: `SRM p = ${fail.p?.toExponential?.(1) ?? '?'}; results from a broken split can’t be trusted.` };
    }
    const m = (g.metrics || []).find((x) => x.id === fail.metric);
    if (m) {
      const name = plainName(m);
      return {
        decision: 'refuse',
        emph: change(m, m.lift),
        headline: `${name} ${be(name)} ${change(m, m.lift)} with ${variant}, so it’s blocked.`,
        detail: `Flagsmith is ${pct(m.pViolates)} sure${total ? ` across ${fmt(total)} shoppers` : ''}. Rollout is refused while this rule is red.`,
      };
    }
    return { decision: 'refuse', headline: `${variant} is blocked.`, detail: fail.label };
  }
  if (g.decision === 'ship' && p) {
    const name = plainName(p);
    return { decision: 'ship', emph: change(p, p.lift), headline: `${name} ${be(name)} ${change(p, p.lift)} with ${variant}, and no rule broke.`, detail: 'Cleared. It ships when a person approves.' };
  }
  if (!p) return { decision: 'wait', headline: 'Collecting evidence.', detail: 'Flagsmith hasn’t computed results yet; it refreshes them every few minutes.' };
  const ev = (g.checks || []).find((c) => c.id === 'evidence');
  if (ev?.status === 'wait') {
    const nMin = Math.min(p.n.control || 0, p.n[variant] || 0);
    return { decision: 'wait', headline: 'Collecting evidence.', detail: `Flagsmith needs ${g.rules?.minPerVariant ?? 50} shoppers per group; the smaller has ${fmt(nMin)}.` };
  }
  return {
    decision: DECISION[g.decision] ? g.decision : 'wait',
    headline: `Nothing broke yet, but ${variant} hasn’t proven it’s better.`,
    detail: `${plainName(p)} ${change(p, p.lift) ?? 'unchanged'} so far; ${pct(p.pBetter)} chance ${variant} is better (needs ${pct(g.rules?.primaryWin ?? 0.95)}).`,
  };
}

/** Markdown report of a gate verdict, for $GITHUB_STEP_SUMMARY and PR comments. */
export function markdownSummary(v) {
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const variant = v.variant || 'v2';
  const word = { ship: 'CLEARED', refuse: 'REFUSED', wait: 'WAITING', done: 'DONE' }[v.decision] || 'ERROR';
  const icon = { pass: '✔', fail: '✘', wait: '…' };
  const lines = [`### Spanlift gate: ${word}`, ''];
  if (v.experiment) {
    lines.push(`**${esc(v.experiment.name)}** (flag \`${esc(v.experiment.feature)}\`, variant \`${esc(variant)}\`)${v.asOf ? ` · Flagsmith results as of ${esc(v.asOf)}` : ''}`, '');
  }
  const s = story({ gate: v });
  lines.push(`> ${s.headline} ${s.detail}`, '');
  if (v.checks?.length) {
    lines.push('| | Rule |', '|---|---|');
    for (const c of v.checks) lines.push(`| ${icon[c.status] || ' '} | ${esc(c.label)} |`);
    lines.push('');
  }
  if (v.metrics?.length) {
    lines.push(`| Metric | Role | Control | ${esc(variant)} | Change | 95% range | Chance ${esc(variant)} is better |`, '|---|---|---:|---:|---:|---|---:|');
    for (const m of v.metrics) {
      const mean = (x) => (x == null ? '—' : fmt(x, Math.abs(x) < 10 ? 3 : 1));
      const ci = m.ci ? `${signed(m.ci[0])} to ${signed(m.ci[1])}` : '—';
      lines.push(`| ${esc(m.name)} | ${m.role} | ${mean(m.mean?.control)} | ${mean(m.mean?.[variant])} | ${signed(m.lift)} | ${ci} | ${pct(m.pBetter)} |`);
    }
    lines.push('');
  }
  if (v.decision === 'refuse') lines.push(`Rolling out \`${esc(variant)}\` is refused in code while a rule is red. Keeping control is always allowed.`, '');
  if (v.decision === 'ship') lines.push(`The gate cleared \`${esc(variant)}\`. A person still approves the rollout.`, '');
  return `${lines.join('\n')}\n`;
}
