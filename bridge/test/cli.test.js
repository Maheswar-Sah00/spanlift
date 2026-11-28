// The spanlift CLI, run as a real process against a local mock server that plays both
// Flagsmith's Admin API (for `gate`) and the bridge's console API (for `status`, `watch`).
// Nothing here talks to a real Flagsmith or a real bridge.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { compileConfig } from '../src/mapper.js';
import { parseDuration, colorEnabled, sparkline, bar } from '../src/cli/term.js';

const CLI = fileURLToPath(new URL('../bin/spanlift.js', import.meta.url));
const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const fixture = (flag) => JSON.parse(readFileSync(new URL(`./fixtures/state-${flag}.json`, import.meta.url), 'utf8'));
const SLOW = { timeout: 120_000 }; // the build machine is CPU-starved; spawning node can take seconds
const TOKEN = 'test-token';
const ANSI = /\x1b\[/;

// ---------- mock Flagsmith: the environment key in the path picks the scenario ----------
const experiment = {
  id: 2, name: 'Checkout v2: price lock', status: 'running', hypothesis: 'h',
  feature: { name: 'checkout_v2', initial_value: 'v1', multivariate_options: [{ id: 9, key: 'v2', string_value: 'v2' }] },
  metrics: [
    { metric: 1, metric_name: 'Revenue per order', aggregation: 'sum', direction: 'up', expected_direction: 'increase' },
    { metric: 2, metric_name: 'Checkout latency (ms)', aggregation: 'mean', direction: 'down', expected_direction: 'not_increase' },
    { metric: 3, metric_name: 'Orders completed', aggregation: 'occurrence', direction: 'up', expected_direction: 'not_decrease' },
  ],
};
const v = (n, mean) => ({ n, sum: n * mean, sum_squares: n * mean * mean * 1.1 });
const results = ({ n = 120, rev, lat, done = 0.5 }) => ({
  results: {
    as_of: new Date().toISOString(),
    payload: {
      srm_p_value: 0.4,
      metrics: [
        { metric_id: 1, variants: { control: v(n, 100), v2: v(n, 104) }, inference: { v2: { lift: 0.04, ci_low: -0.01, ci_high: 0.09, chance_to_win: rev } } },
        { metric_id: 2, variants: { control: v(n, 300), v2: v(n, 480) }, inference: { v2: { lift: 0.6, ci_low: 0.5, ci_high: 0.7, chance_to_win: lat } } },
        { metric_id: 3, variants: { control: v(n, 1), v2: v(n, 1) }, inference: { v2: { lift: 0, ci_low: -0.01, ci_high: 0.01, chance_to_win: done } } },
      ],
    },
  },
});
const SCENARIOS = {
  ship: () => results({ rev: 0.99, lat: 0.6 }),
  refuse: () => results({ rev: 0.99, lat: 0.00145 }),
  wait: () => results({ n: 20, rev: 0.6, lat: 0.5 }),
};
let resultCalls = {};
let calls = [];

function flagsmith(req, res, body) {
  const send = (code, data) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
  calls.push(`${req.method} ${req.url}`);
  const url = new URL(req.url, 'http://mock');
  if (url.pathname === '/api/v1/identities/') {
    // verify(): every fresh identity gets the decided value
    return send(200, { flags: [{ feature: { name: 'checkout_v2' }, feature_state_value: 'v1' }] });
  }
  if (req.headers.authorization !== `Token ${TOKEN}`) return send(401, { detail: 'Invalid token.' });
  const m = url.pathname.match(/^\/api\/v1\/environments\/([^/]+)\/experiments\/(?:(\d+)\/)?(results\/(?:refresh\/)?|complete\/)?$/);
  if (!m) return send(404, { detail: 'Not found.' });
  const [, env, id, tail] = m;
  if (!id) return send(200, { results: [{ id: 2, status: 'running', feature: { name: 'checkout_v2' } }] });
  if (!tail) return send(200, experiment);
  if (tail === 'results/refresh/') return send(202, {});
  if (tail === 'complete/') return send(200, { ...experiment, status: 'completed', rollout_decision: JSON.parse(body || '{}').rollout_decision });
  resultCalls[env] = (resultCalls[env] || 0) + 1;
  // "flip": waits for the first two looks, then clears
  const scenario = env === 'flip' ? (resultCalls[env] <= 2 ? 'wait' : 'ship') : env;
  return SCENARIOS[scenario] ? send(200, SCENARIOS[scenario]()) : send(404, { detail: 'Not found.' });
}

// ---------- mock bridge: fixtures recorded from the real console API ----------
function bridge(req, res) {
  const url = new URL(req.url, 'http://mock');
  const flag = ['checkout_v2', 'assistant_model'].includes(url.searchParams.get('flag')) ? url.searchParams.get('flag') : 'checkout_v2';
  const state = fixture(flag);
  if (url.pathname === '/api/state') return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(state));
  if (url.pathname === '/api/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    res.write(`data: ${JSON.stringify(state)}\n\n`);
    let i = 0;
    const timer = setInterval(() => {
      i++;
      const at = Date.now();
      state.feed.push(
        { type: 'metric', event: 'checkout.latency_ms', value: 905, flag, variant: 'v2', identifier: `w${i}`, traceId: `slow${i}`, status: 'unset', at },
        { type: 'metric', event: 'checkout.latency_ms', value: 1200, flag, variant: 'control', identifier: `x${i}`, traceId: `fail${i}`, status: 'error', at },
      );
      res.write(`data: ${JSON.stringify(state)}\n\n`);
    }, 250);
    res.on('close', () => clearInterval(timer));
    return;
  }
  res.writeHead(404).end();
}

let server, base;
before(async () => {
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => (req.url.startsWith('/api/v1/') ? flagsmith(req, res, body) : bridge(req, res)));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.closeAllConnections?.(); server.close(); });

// ---------- running the CLI ----------
function cleanEnv(extra) {
  const env = {};
  for (const [k, val] of Object.entries(process.env)) if (!/^(FLAGSMITH_|SPANLIFT_|NO_COLOR$|FORCE_COLOR$)/.test(k)) env[k] = val;
  return { ...env, ...extra };
}
const gateEnv = (envKey, extra = {}) => ({ FLAGSMITH_API: `${base}/api/v1`, FLAGSMITH_ADMIN_TOKEN: TOKEN, FLAGSMITH_ENV_KEY: envKey, ...extra });

function run(args, { env = {}, cwd, until } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI, ...args], { env: cleanEnv(env), cwd });
    let stdout = '', stderr = '', killed = false;
    const check = () => { if (until && !killed && until(stdout)) { killed = true; child.kill(); } };
    child.stdout.on('data', (d) => { stdout += d; check(); });
    child.stderr.on('data', (d) => { stderr += d; });
    // A long-running command whose expected output never shows would hang the run; fail it instead.
    const guard = until ? setTimeout(() => child.kill(), 30_000) : null;
    child.on('error', reject);
    child.on('close', (code) => { clearTimeout(guard); resolve({ code, stdout, stderr, killed }); });
  });
}

// ---------- basics ----------
test('--version, help and an unknown command', SLOW, async () => {
  const ver = await run(['--version']);
  assert.equal(ver.code, 0);
  assert.equal(ver.stdout.trim(), VERSION);
  const help = await run(['help']);
  assert.equal(help.code, 0);
  for (const cmd of ['status', 'watch', 'gate', 'bridge', 'init', 'demo']) assert.match(help.stdout, new RegExp(`spanlift ${cmd}`));
  const bad = await run(['frobnicate']);
  assert.equal(bad.code, 64);
  assert.match(bad.stderr, /unknown command/);
  const badFlag = await run(['status', '--nope']);
  assert.equal(badFlag.code, 64);
});

test('terminal helpers: durations, NO_COLOR, bars', () => {
  assert.equal(parseDuration('30m'), 1_800_000);
  assert.equal(parseDuration('1h30m'), 5_400_000);
  assert.equal(parseDuration('250ms'), 250);
  assert.equal(parseDuration('45'), 45_000);
  assert.throws(() => parseDuration('soon'), /not a duration/);
  const tty = { isTTY: true };
  assert.equal(colorEnabled(tty, {}), true);
  assert.equal(colorEnabled(tty, { NO_COLOR: '1' }), false);
  assert.equal(colorEnabled(tty, { NO_COLOR: '' }), true, 'an empty NO_COLOR does not count');
  assert.equal(colorEnabled({ isTTY: false }, {}), false, 'no colour when piped');
  assert.equal(colorEnabled({ isTTY: false }, { FORCE_COLOR: '1' }), true);
  assert.equal(colorEnabled({ isTTY: false }, { FORCE_COLOR: '1', NO_COLOR: '1' }), false, 'NO_COLOR wins');
  assert.equal(bar(10, 10, 4), '████');
  assert.equal(bar(5, 10, 4), '██');
  assert.equal(sparkline([0, 1, 4]), '▁▅█');
});

// ---------- gate ----------
test('gate: exit 0 when cleared, 1 when refused, 2 while waiting', SLOW, async () => {
  const ship = await run(['gate'], { env: gateEnv('ship') });
  assert.equal(ship.code, 0, ship.stderr);
  assert.match(ship.stdout, /Gate: SHIP: v2 cleared/);
  assert.doesNotMatch(ship.stdout, ANSI, 'no colour when piped');

  const refuse = await run(['gate'], { env: gateEnv('refuse') });
  assert.equal(refuse.code, 1, refuse.stderr);
  assert.match(refuse.stdout, /✘ Checkout latency \(ms\) went up \+60\.0%/);
  assert.match(refuse.stdout, /Gate: REFUSED/);

  const wait = await run(['gate', '--flag', 'checkout_v2'], { env: gateEnv('wait') });
  assert.equal(wait.code, 2, wait.stderr);
  assert.match(wait.stdout, /Gate: WAIT/);
});

test('gate --json prints the verdict and keeps the exit code', SLOW, async () => {
  const r = await run(['gate', '--json'], { env: gateEnv('refuse') });
  assert.equal(r.code, 1);
  const verdict = JSON.parse(r.stdout);
  assert.equal(verdict.decision, 'refuse');
  assert.equal(verdict.variant, 'v2');
  assert.equal(verdict.checks.find((c) => c.id === 'guardrail:2').status, 'fail');
});

test('gate: exit 70 on errors, and the environment key never appears in the message', SLOW, async () => {
  const badToken = await run(['gate'], { env: gateEnv('secret-env-key', { FLAGSMITH_ADMIN_TOKEN: 'wrong' }) });
  assert.equal(badToken.code, 70);
  assert.match(badToken.stderr, /401/);
  assert.doesNotMatch(badToken.stderr, /secret-env-key/);

  const down = await run(['gate'], { env: gateEnv('ship', { FLAGSMITH_API: 'http://127.0.0.1:9/api/v1' }) });
  assert.equal(down.code, 70);

  const unset = await run(['gate']);
  assert.equal(unset.code, 70);
  assert.match(unset.stderr, /FLAGSMITH_ADMIN_TOKEN and FLAGSMITH_ENV_KEY/);
});

test('gate --wait polls until the decision is no longer "wait"', SLOW, async () => {
  resultCalls = {};
  const r = await run(['gate', '--wait', '--interval', '50ms', '--timeout', '1m'], { env: gateEnv('flip') });
  assert.equal(r.code, 0, r.stderr);
  assert.equal(resultCalls.flip, 3, 'two waits, then cleared');
  assert.equal((r.stderr.match(/WAIT/g) || []).length, 2);
  assert.match(r.stdout, /SHIP: v2 cleared/);
});

test('gate --wait stops at the timeout with exit 2', SLOW, async () => {
  const r = await run(['gate', '--wait', '--interval', '100ms', '--timeout', '400ms', '--json'], { env: gateEnv('wait') });
  assert.equal(r.code, 2);
  assert.match(r.stderr, /TIMEOUT/);
  assert.equal(JSON.parse(r.stdout).decision, 'wait', 'stdout stays pure JSON while waiting');
});

test('gate --summary appends a markdown report (for $GITHUB_STEP_SUMMARY)', SLOW, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'spanlift-summary-'));
  try {
    const file = join(dir, 'summary.md');
    writeFileSync(file, '# Deploy\n');
    const r = await run(['gate', '--summary', file], { env: gateEnv('refuse') });
    assert.equal(r.code, 1);
    const md = readFileSync(file, 'utf8');
    assert.match(md, /^# Deploy\n/, 'appends, does not overwrite');
    assert.match(md, /### Spanlift gate: REFUSED/);
    assert.match(md, /\| ✘ \| Checkout latency \(ms\) went up/);
    assert.match(md, /\| Checkout latency \(ms\) \| guardrail \|/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('gate --approve on a refused experiment exits 1 and never completes it', SLOW, async () => {
  calls = [];
  const r = await run(['gate', '--approve', '--as', 'Tester'], { env: gateEnv('refuse') });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /Refused: the gate has not cleared v2/);
  assert.ok(!calls.some((c) => c.includes('/complete/')), 'complete must not be called');
});

test('gate --keep-control --as completes the (mock) experiment and verifies fresh identities', SLOW, async () => {
  calls = [];
  const r = await run(['gate', '--keep-control', '--as', 'Tester'], { env: gateEnv('refuse') });
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /Rolled out "v1" \(approved by Tester\)\./);
  assert.match(r.stdout, /Verified on 25\/25 fresh identities\./);
  assert.equal(calls.filter((c) => c.startsWith('POST') && c.includes('/complete/')).length, 1);
});

// ---------- status ----------
test('status summarises both experiments; NO_COLOR gives plain text', SLOW, async () => {
  const r = await run(['status', '--url', base], { env: { NO_COLOR: '1', FORCE_COLOR: '1' } });
  assert.equal(r.code, 0, r.stderr);
  assert.doesNotMatch(r.stdout, ANSI);
  assert.match(r.stdout, /✘ BLOCKED\s+Checkout v2: price lock/);
  assert.match(r.stdout, /Checkout time is 67% slower with v2, so it’s blocked\./);
  assert.match(r.stdout, /✔ CLEARED\s+Shop assistant: 3x smaller model/);
  assert.match(r.stdout, /shoppers\s+control\s+3,043\s+█+/);
  assert.match(r.stdout, /v2\s+3,188\s+█+/);
  assert.match(r.stdout, /time\s+control\s+[▁-█]+\s+typical 132 ms/);
  assert.match(r.stdout, /Flagsmith accepted 5,696 events/);
  assert.match(r.stdout, /Release reviewer asked to ship v2 → refused/);
});

test('status colours only when asked (FORCE_COLOR) or on a terminal', SLOW, async () => {
  const piped = await run(['status', '--url', base, '--flag', 'checkout_v2']);
  assert.doesNotMatch(piped.stdout, ANSI);
  const forced = await run(['status', '--url', base, '--flag', 'checkout_v2'], { env: { FORCE_COLOR: '1' } });
  assert.match(forced.stdout, ANSI);
});

test('status --json and an unreachable bridge', SLOW, async () => {
  const r = await run(['status', '--url', base, '--json']);
  assert.equal(r.code, 0);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.experiments.map((e) => [e.flag, e.decision]), [['checkout_v2', 'refuse'], ['assistant_model', 'ship']]);
  assert.deepEqual(out.experiments[0].shoppers, { control: 3043, v2: 3188 });
  assert.equal(out.sink.accepted, 5696);

  const down = await run(['status', '--url', 'http://127.0.0.1:9']);
  assert.equal(down.code, 70);
  assert.match(down.stderr, /Can’t reach the Spanlift bridge at http:\/\/127\.0\.0\.1:9/);
});

// ---------- watch ----------
test('watch streams the gate line and new checkouts (piped: one line each)', SLOW, async () => {
  const r = await run(['watch', '--url', base, '--flag', 'checkout_v2'], {
    env: { NO_COLOR: '1' },
    until: (out) => /control\s+failed\s+✘\s+failed/.test(out) && /905 ms/.test(out),
  });
  assert.ok(r.killed, `watch should keep running until stopped; got exit ${r.code}: ${r.stderr}
--- stdout ---
${r.stdout}`);
  assert.match(r.stdout, /BLOCKED\s+Checkout time is 67% slower with v2/);
  assert.match(r.stdout, /v2\s+905 ms\s+█+\S*\s+slow\s+→ event sent/);
  assert.doesNotMatch(r.stdout, ANSI);
});

// ---------- init and bridge ----------
test('init writes a valid starter spanlift.yaml and refuses to overwrite it', SLOW, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'spanlift-init-'));
  try {
    const first = await run(['init'], { cwd: dir });
    assert.equal(first.code, 0, first.stderr);
    const file = join(dir, 'spanlift.yaml');
    const text = readFileSync(file, 'utf8');
    const cfg = compileConfig(YAML.parse(text));
    assert.ok(cfg.experiments.has('checkout_v2'));
    assert.ok(cfg.metrics.some((m) => m.value === 'duration_ms'));
    writeFileSync(file, 'experiments:\n  - flag: mine\n');
    const second = await run(['init'], { cwd: dir });
    assert.equal(second.code, 1);
    assert.match(second.stderr, /already exists/);
    assert.equal(readFileSync(file, 'utf8'), 'experiments:\n  - flag: mine\n', 'left untouched');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('bridge checks its config first, then serves', SLOW, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'spanlift-bridge-'));
  try {
    writeFileSync(join(dir, 'broken.yaml'), 'metrics: []\n');
    const broken = await run(['bridge', '--config', 'broken.yaml'], { cwd: dir, env: { FLAGSMITH_ENV_KEY: 'k' } });
    assert.equal(broken.code, 78);
    assert.match(broken.stderr, /list at least one experiment flag/);

    const missing = await run(['bridge', '--config', 'nope.yaml'], { cwd: dir, env: { FLAGSMITH_ENV_KEY: 'k' } });
    assert.equal(missing.code, 78);
    assert.match(missing.stderr, /spanlift init/);

    await run(['init'], { cwd: dir });
    // No admin token: no gate, so nothing is ever sent anywhere. Port 0 = any free port.
    const up = await run(['bridge', '--port', '0', '--otlp-port', '0'], {
      cwd: dir,
      env: { FLAGSMITH_ENV_KEY: 'k', FLAGSMITH_EVENTS_URL: 'http://127.0.0.1:9/api/v1/events' },
      until: (out) => /console API on/.test(out),
    });
    assert.ok(up.killed, up.stderr);
    assert.match(up.stdout, /spanlift\.yaml \(1 experiment flag, 4 metrics\)/);
    assert.match(up.stdout, /gate is off/);
    assert.ok(existsSync(join(dir, 'spanlift.yaml')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
