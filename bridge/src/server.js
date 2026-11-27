// spanlift-bridge: an OTLP/HTTP (JSON) trace receiver that feeds Flagsmith Experimentation.
//
//   OTel Collector --otlp_http(json)--> :4318/v1/traces --> Flagsmith /v1/events
//                                        :7070/api/state, /api/stream (console)

import http from 'node:http';
import { gunzipSync } from 'node:zlib';
import { readFileSync, existsSync } from 'node:fs';
import YAML from 'yaml';
import { flattenTraces } from './otlp.js';
import { Mapper, compileConfig } from './mapper.js';
import { FlagsmithSink } from './sink.js';
import { LiveView } from './live.js';
import { Gate } from './gate.js';
import { FeatureHealth } from './health.js';

const configPath = process.env.SPANLIFT_CONFIG || new URL('../spanlift.yaml', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const cfg = compileConfig(YAML.parse(readFileSync(configPath, 'utf8')));
const mapper = new Mapper(cfg);
const live = new LiveView();
const sink = new FlagsmithSink({
  url: process.env.FLAGSMITH_EVENTS_URL || 'http://localhost:8000/api/v1/events',
  environmentKey: process.env.FLAGSMITH_ENV_KEY,
});
const READONLY = process.env.SPANLIFT_READONLY === '1';
const FLAGS = [...cfg.experiments];
// One gate per experiment flag in spanlift.yaml. The rules are the same for every experiment.
const gates = new Map(process.env.FLAGSMITH_ADMIN_TOKEN
  ? FLAGS.map((flag) => [flag, new Gate({
      api: process.env.FLAGSMITH_API || 'http://localhost:8000/api/v1',
      adminToken: process.env.FLAGSMITH_ADMIN_TOKEN,
      environmentKey: process.env.FLAGSMITH_ENV_KEY,
      flag,
      variant: process.env.SPANLIFT_VARIANT || 'v2',
    })])
  : []);
const verdicts = new Map();
// The gate's verdict also lands in Flagsmith's own dashboard as Feature Health.
const health = gates.size && process.env.SPANLIFT_FEATURE_HEALTH !== '0'
  ? new FeatureHealth({
      api: process.env.FLAGSMITH_API || 'http://localhost:8000/api/v1',
      adminToken: process.env.FLAGSMITH_ADMIN_TOKEN,
      environmentKey: process.env.FLAGSMITH_ENV_KEY,
      publicUrl: process.env.SPANLIFT_PUBLIC_URL || 'http://127.0.0.1:7077',
    })
  : null;
async function pollGate(flag) {
  const todo = flag ? [flag] : [...gates.keys()];
  await Promise.all(todo.map(async (f) => {
    const gate = gates.get(f);
    if (!gate) return;
    try { verdicts.set(f, await gate.check()); } catch (err) { verdicts.set(f, { decision: 'error', error: err.message, checks: [], metrics: [] }); }
    await health?.report(f, verdicts.get(f));
  }));
}
setInterval(() => pollGate(), 15_000).unref();
void pollGate();
const pickFlag = (f) => (f && cfg.experiments.has(f) ? f : FLAGS[0]);
const consolePath = new URL('../console/index.html', import.meta.url);

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      let buf = Buffer.concat(chunks);
      if (req.headers['content-encoding'] === 'gzip') buf = gunzipSync(buf);
      resolve(buf);
    });
    req.on('error', reject);
  });
}

const otlp = http.createServer(async (req, res) => {
  if (req.method !== 'POST' || !req.url.startsWith('/v1/traces')) {
    res.writeHead(404).end();
    return;
  }
  if (!String(req.headers['content-type'] || '').includes('json')) {
    res.writeHead(415, { 'Content-Type': 'application/json' }).end('{"error":"send OTLP/HTTP with encoding: json"}');
    return;
  }
  try {
    const spans = flattenTraces(JSON.parse((await readBody(req)).toString('utf8')));
    const { events, observations } = mapper.process(spans);
    live.observe(spans.length, observations);
    if (events.length) sink.push(events);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
  } catch (err) {
    console.error('bad OTLP payload:', err.message);
    res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: err.message }));
  }
});

// One shape for /api/state and every /api/stream message, so the live page never
// loses the gate's verdict between polls. `flag` picks the experiment shown.
const state = (flag) => ({
  ...live.snapshot(sink.stats),
  flag,
  experiments: FLAGS.map((f) => {
    const v = verdicts.get(f);
    return { flag: f, name: v?.experiment?.name || f, decision: v?.decision || 'wait' };
  }),
  gate: verdicts.get(flag) || null,
  gateLog: gates.get(flag)?.log.slice(-5) || [],
  health: health ? health.statusOf(flag) : null,
  readonly: READONLY,
  shopUrl: process.env.SPANLIFT_SHOP_URL || null,
  assistantUrl: process.env.SPANLIFT_ASSISTANT_URL || null,
});

const clients = new Map(); // response -> flag
const api = http.createServer(async (req, res) => {
  const query = new URL(req.url, 'http://spanlift').searchParams;
  const flag = pickFlag(query.get('flag'));
  req.url = req.url.split('?')[0];
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  if (req.url === '/api/state') {
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(state(flag)));
  } else if (req.url === '/api/gate' && req.method === 'GET') {
    await pollGate(flag);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(verdicts.get(flag) || null));
  } else if (req.url === '/api/gate/approve' && req.method === 'POST') {
    const send = (code, body) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    if (!gates.size) return send(503, { error: 'Gate not configured: set FLAGSMITH_ADMIN_TOKEN' });
    if (READONLY) return send(403, { error: 'This is a read-only public demo. Approvals are disabled here.' });
    try {
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      const { choice, approver } = body;
      const target = pickFlag(body.flag || query.get('flag'));
      if (!['variant', 'control'].includes(choice)) return send(400, { error: 'choice must be "variant" or "control"' });
      const result = await gates.get(target).approve({ choice, approver });
      await pollGate(target);
      send(200, result);
    } catch (err) {
      send(err.status || 500, { error: err.message, verdict: err.verdict });
    }
  } else if (req.url === '/api/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    clients.set(res, flag);
    req.on('close', () => clients.delete(res));
  } else if (req.url === '/' || req.url === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(readFileSync(consolePath));
  } else if (/^\/art\/[a-z0-9-]+\.(jpe?g|png|webp)$/.test(req.url)) {
    // The console's illustrations. The pattern allows no slashes or dots in the name, so no path escapes art/.
    const file = new URL(`../console${req.url}`, import.meta.url);
    if (!existsSync(file)) return res.writeHead(404).end();
    const type = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[req.url.split('.').pop()];
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600' }).end(readFileSync(file));
  } else if (req.url === '/healthz') {
    res.writeHead(200).end('ok');
  } else {
    res.writeHead(404).end();
  }
});
setInterval(() => {
  if (!clients.size) return;
  const msgs = new Map();
  for (const [c, f] of clients) {
    if (!msgs.has(f)) msgs.set(f, `data: ${JSON.stringify(state(f))}\n\n`);
    c.write(msgs.get(f));
  }
}, 1000).unref();

otlp.listen(Number(process.env.OTLP_PORT || 4318), () =>
  console.log(`spanlift-bridge: OTLP/HTTP on :${process.env.OTLP_PORT || 4318}, experiments: ${[...cfg.experiments].join(', ')}, metrics: ${cfg.metrics.map((m) => m.event).join(', ')}`));
api.listen(Number(process.env.API_PORT || 7070), () => console.log(`spanlift-bridge: console API on :${process.env.API_PORT || 7070}`));

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { await sink.close(); process.exit(0); });
