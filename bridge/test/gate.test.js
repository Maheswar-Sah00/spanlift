import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, pBetter, pUp, pViolates, Gate, srmPValue } from '../src/gate.js';

// Shapes mirror Flagsmith's experiment detail and results payload.
const experiment = {
  id: 2, name: 'Checkout v2: price lock', status: 'running', hypothesis: 'h', feature: { name: 'checkout_v2' },
  metrics: [
    { metric: 1, metric_name: 'Revenue per order', aggregation: 'sum', direction: 'up', expected_direction: 'increase' },
    { metric: 2, metric_name: 'Checkout latency (ms)', aggregation: 'mean', direction: 'down', expected_direction: 'not_increase' },
    { metric: 3, metric_name: 'Orders completed', aggregation: 'occurrence', direction: 'up', expected_direction: 'not_decrease' },
  ],
};
const v = (n, mean) => ({ n, sum: n * mean, sum_squares: n * mean * mean * 1.1 });
const results = ({ n = 120, rev = 0.5, lat = 0.5, done = 0.5, srm = 0.4 } = {}) => ({
  as_of: new Date().toISOString(),
  payload: {
    srm_p_value: srm,
    metrics: [
      { metric_id: 1, variants: { control: v(n, 100), v2: v(n, 101) }, inference: { v2: { lift: 0.01, ci_low: -0.05, ci_high: 0.07, chance_to_win: rev } } },
      { metric_id: 2, variants: { control: v(n, 300), v2: v(n, 480) }, inference: { v2: { lift: 0.6, ci_low: 0.5, ci_high: 0.7, chance_to_win: lat } } },
      { metric_id: 3, variants: { control: v(n, 1), v2: v(n, 1) }, inference: { v2: { lift: 0, ci_low: -0.01, ci_high: 0.01, chance_to_win: done } } },
    ],
  },
});

test('direction: Flagsmith flips chance_to_win for lower-is-better metrics; the gate reads it that way', () => {
  // Real payload: latency +99.9%, CI [+34%, +166%], chance_to_win 0.00145
  assert.equal(pBetter('down', 0.00145), 0.00145);
  assert.ok(Math.abs(pUp('down', 0.00145) - 0.99855) < 1e-9);
  assert.ok(pViolates('not_increase', 'down', 0.00145) > 0.95);
  assert.ok(Math.abs(pViolates('not_decrease', 'up', 0.2) - 0.8) < 1e-9);
});

test('refuses when latency rose with >= 95% certainty, even if revenue looks fine', () => {
  const r = evaluate(experiment, results({ rev: 0.99, lat: 0.00145 }));
  assert.equal(r.decision, 'refuse');
  const lat = r.checks.find((c) => c.id === 'guardrail:2');
  assert.equal(lat.status, 'fail');
  assert.match(lat.label, /went up \+60\.0%/);
});

test('ships only when the primary wins and every guardrail is clean', () => {
  assert.equal(evaluate(experiment, results({ rev: 0.97, lat: 0.6, done: 0.5 })).decision, 'ship');
});

test('waits when the primary has not won yet', () => {
  assert.equal(evaluate(experiment, results({ rev: 0.8, lat: 0.6 })).decision, 'wait');
});

test('waits below 50 shoppers per variant', () => {
  const r = evaluate(experiment, results({ n: 30, rev: 0.99, lat: 0.9 }));
  assert.equal(r.decision, 'wait');
  assert.equal(r.checks.find((c) => c.id === 'evidence').status, 'wait');
});

test('refuses on a broken traffic split (SRM)', () => {
  assert.equal(evaluate(experiment, results({ rev: 0.99, lat: 0.9, srm: 1e-6 })).decision, 'refuse');
});

test('waits with no results and no experiment', () => {
  assert.equal(evaluate(experiment, null).decision, 'wait');
  assert.equal(evaluate(null, null).decision, 'wait');
});

test('approve() rejects a variant rollout the gate refused, and never calls complete', async () => {
  const calls = [];
  const fake = async (url, init = {}) => {
    calls.push(`${init.method || 'GET'} ${url}`);
    const body = url.endsWith('/experiments/') ? { results: [{ id: 2, status: 'running', feature: 1 }] }
      : url.endsWith('/experiments/2/') ? { ...experiment, feature: { name: 'checkout_v2', multivariate_options: [{ id: 1, key: 'v2' }] } }
      : url.endsWith('/results/') ? results({ rev: 0.99, lat: 0.00145 }) : {};
    return { ok: true, status: 200, text: async () => JSON.stringify(body), json: async () => body };
  };
  const gate = new Gate({ api: 'http://fs/api/v1', adminToken: 't', environmentKey: 'e', flag: 'checkout_v2', fetchImpl: fake });
  await assert.rejects(gate.approve({ choice: 'variant', approver: 'Asha' }), (err) => err.status === 409 && /Refused/.test(err.message));
  assert.ok(!calls.some((c) => c.includes('/complete/')), 'complete must not be called');
  assert.equal(gate.log.at(-1).outcome, 'refused');
});

test('a guardrail with zero events in both variants is clean, not "waiting"', () => {
  const exp = { ...experiment, metrics: [...experiment.metrics, { metric: 4, metric_name: 'Orders failed', aggregation: 'occurrence', direction: 'down', expected_direction: 'not_increase' }] };
  const res = results({ rev: 0.97, lat: 0.6 });
  res.payload.metrics.push({ metric_id: 4, variants: { control: { n: 120, sum: 0, sum_squares: 0 }, v2: { n: 120, sum: 0, sum_squares: 0 } }, inference: {} });
  const r = evaluate(exp, res);
  assert.equal(r.checks.find((c) => c.id === 'guardrail:4').status, 'pass');
  assert.equal(r.decision, 'ship');
});

test('a "must not rise" guardrail with zero events in the variant passes even if control had some', () => {
  const exp = { ...experiment, metrics: [...experiment.metrics, { metric: 4, metric_name: 'Orders failed', aggregation: 'occurrence', direction: 'down', expected_direction: 'not_increase' }] };
  const res = results({ rev: 0.97, lat: 0.6 });
  // Real Flagsmith shape: control 1 failure, variant none -> no inference at all.
  res.payload.metrics.push({ metric_id: 4, variants: { control: { n: 120, sum: 1, sum_squares: 1 }, v2: { n: 120, sum: 0, sum_squares: 0 } }, inference: {} });
  const r = evaluate(exp, res);
  const g = r.checks.find((c) => c.id === 'guardrail:4');
  assert.equal(g.status, 'pass');
  assert.match(g.label, /none with v2/);
  assert.equal(r.decision, 'ship');
});

test('split check: when Flagsmith returns srm_p_value null, Spanlift computes it from Flagsmith own counts', () => {
  // Known values: 298 vs 310 on a 50/50 plan -> chi2 = 0.2368, p = 0.6265; 400 vs 200 -> p ~ 2.5e-16.
  assert.ok(Math.abs(srmPValue(298, 310) - 0.6265) < 1e-3);
  assert.ok(srmPValue(400, 200) < 1e-10);
  const fair = results({ rev: 0.97, lat: 0.6, srm: null });
  const ok = evaluate(experiment, fair).checks.find((c) => c.id === 'srm');
  assert.equal(ok.status, 'pass');
  assert.equal(ok.computed, true);
  const skewed = results({ rev: 0.97, lat: 0.6, srm: null });
  for (const m of skewed.payload.metrics) { m.variants.control.n = 400; m.variants.v2.n = 200; }
  const bad = evaluate(experiment, skewed);
  assert.equal(bad.checks.find((c) => c.id === 'srm').status, 'fail');
  assert.equal(bad.decision, 'refuse');
});
