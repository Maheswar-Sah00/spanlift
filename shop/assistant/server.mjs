// The Astronomy Shop's product assistant: shoppers ask about a product and a small
// language model answers from the product card. Which model a shopper gets is a
// Flagsmith experiment flag (`assistant_model`), evaluated through OpenFeature.
//
// The service has no Spanlift code. Its telemetry is standard OpenTelemetry:
//   - a server span for each question (OTel API; the HTTP auto-instrumentation
//     does not hook ES-module servers),
//   - a GenAI span per model call: `chat <model>`, gen_ai.usage.* (OpenLLMetry),
//   - a `feature_flag.evaluation` span event (OpenFeature's OTel hook).
// The one app attribute is the product's own quality check: did the answer match
// the catalog? (`app.answer.correct`, 1 or 0, set on the request span.)
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { trace, SpanStatusCode, SpanKind } from '@opentelemetry/api';
import { OpenFeature } from '@openfeature/server-sdk';
import { FlagsmithOpenFeatureProvider } from '@openfeature/flagsmith-provider';
import { Flagsmith } from 'flagsmith-nodejs';
import { SpanEventHook } from '@openfeature/open-telemetry-hooks';
import OpenAI from 'openai';

globalThis.__openaiInstrumentation?.manuallyInstrument(OpenAI);

const PORT = Number(process.env.PORT || 7080);
const FLAG = 'assistant_model';
// Variant -> model. The flag picks the variant; the models live here so the
// variant keys Flagsmith reports stay stable ("control", "v2").
const MODELS = {
  control: process.env.MODEL_CONTROL || 'qwen2.5-1.5b-shop',
  v2: process.env.MODEL_V2 || 'qwen2.5-0.5b-shop',
};
const MAX_TOKENS = Number(process.env.MAX_TOKENS || 48);
const catalog = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url), 'utf8'));
const byId = new Map(catalog.map((p) => [p.id, p]));

const tracer = trace.getTracer('shop-assistant');
const llm = new OpenAI({ baseURL: process.env.LLM_BASE_URL || 'http://localhost:11434/v1', apiKey: 'ollama', timeout: 120_000, maxRetries: 0 });

// Flagsmith through OpenFeature, local evaluation with the server-side key (same as checkout).
let experiments = null;
if (process.env.FLAGSMITH_ENVIRONMENT_KEY) {
  const flagsmith = new Flagsmith({
    environmentKey: process.env.FLAGSMITH_ENVIRONMENT_KEY,
    apiUrl: process.env.FLAGSMITH_API_URL || 'http://localhost:8000/api/v1/',
    enableLocalEvaluation: true,
    environmentRefreshIntervalSeconds: 15,
  });
  OpenFeature.addHooks(new SpanEventHook());
  await OpenFeature.setProviderAndWait('flagsmith', new FlagsmithOpenFeatureProvider(flagsmith, { returnValueForDisabledFlags: true, useFlagsmithDefaults: true }));
  experiments = OpenFeature.getClient('flagsmith');
} else {
  console.warn('FLAGSMITH_ENVIRONMENT_KEY not set: every shopper gets the control model');
}

// ---- Questions the shop can grade against its own catalog ----
export const QUESTIONS = {
  price: (p) => `How much does the ${p.name} cost?`,
  under100: (p) => `Does the ${p.name} cost less than $100?`,
};
const money = (n) => n.toFixed(2);
export function grade(kind, product, answer) {
  const a = String(answer || '').toLowerCase().replace(/,/g, '');
  if (kind === 'price') {
    if (a.includes(money(product.price))) return true;
    const whole = Math.trunc(product.price);
    return product.price === whole && new RegExp(`(^|[^0-9.])${whole}(?![0-9])`).test(a);
  }
  if (kind === 'under100') {
    const m = a.match(/\b(yes|no)\b/);
    return !!m && (m[1] === 'yes') === product.price < 100;
  }
  return undefined; // free-form questions are answered but not graded
}

function card(p) {
  return `Product: ${p.name}\nPrice: $${money(p.price)} (US dollars)\nCategories: ${p.categories.join(', ')}\nDescription: ${p.description.slice(0, 280)}`;
}

async function answer({ session, productId, kind, question }) {
  const product = byId.get(productId);
  if (!product) throw Object.assign(new Error('unknown product'), { status: 400 });
  const q = kind && QUESTIONS[kind] ? QUESTIONS[kind](product) : String(question || '').slice(0, 300);
  if (!q.trim()) throw Object.assign(new Error('ask a question'), { status: 400 });

  const variant = experiments ? await experiments.getStringValue(FLAG, 'control', { targetingKey: session }) : 'control';
  const model = MODELS[variant] || MODELS.control;
  const t0 = performance.now();
  const res = await llm.chat.completions.create({
    model,
    temperature: 0,
    max_tokens: MAX_TOKENS,
    messages: [
      { role: 'system', content: 'You are the Astronomy Shop product assistant. Answer the shopper in one short sentence, using only the product card. Start yes/no answers with Yes or No.' },
      { role: 'user', content: `${card(product)}\n\nQuestion: ${q}` },
    ],
  });
  const text = res.choices?.[0]?.message?.content?.trim() || '';
  const correct = kind ? grade(kind, product, text) : undefined;
  if (correct !== undefined) trace.getActiveSpan()?.setAttribute('app.answer.correct', correct ? 1 : 0);
  return { question: q, answer: text, ms: Math.round(performance.now() - t0), correct, variant };
}

// ---- HTTP ----
const page = new URL('./public/index.html', import.meta.url);
function body(req) {
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', (c) => { s += c; if (s.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(Object.assign(e, { status: 400 })); } });
    req.on('error', reject);
  });
}
const send = (res, code, obj) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(obj));

// One server span per question; the flag evaluation, the GenAI span and the grade all hang off it.
function askSpan(req, res) {
  return tracer.startActiveSpan('POST /api/ask', { kind: SpanKind.SERVER, attributes: { 'http.request.method': 'POST', 'http.route': '/api/ask' } }, async (span) => {
    let code = 200;
    try {
      const b = await body(req);
      if (!b.session) { code = 400; return send(res, code, { error: 'session is required' }); }
      const out = await answer(b);
      // The shopper doesn't see which model answered: it's a blind test.
      send(res, code, { question: out.question, answer: out.answer, ms: out.ms, correct: out.correct });
    } catch (err) {
      code = err.status || 502;
      if (code >= 500) {
        console.error('ask failed:', err.message);
        span.recordException(err);
        span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
      }
      send(res, code, { error: err.status ? err.message : 'The assistant could not answer right now.' });
    } finally {
      span.setAttribute('http.response.status_code', code);
      span.end();
    }
  });
}

// Where "View in the shop" links go. Empty means the page uses this host on port 8080.
const SHOP_URL = String(process.env.SHOP_URL || '').replace(/["<>]/g, '');
// Product photos: the OpenTelemetry Demo's own, resized (public/img).
const IMG = /^\/img\/([A-Za-z0-9_-]+\.jpg)$/;

http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'POST' && url === '/api/ask') return askSpan(req, res);
  if (req.method === 'GET' && url === '/api/products') return send(res, 200, catalog);
  if (req.method === 'GET' && url === '/healthz') return res.writeHead(200).end('ok');
  if (req.method === 'GET' && (url === '/' || url === '/index.html')) {
    const html = readFileSync(page, 'utf8').replace('%SHOP_URL%', SHOP_URL);
    return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }).end(html);
  }
  const img = req.method === 'GET' && url.match(IMG);
  if (img) {
    try {
      const buf = readFileSync(new URL(`./public/img/${img[1]}`, import.meta.url));
      return res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' }).end(buf);
    } catch { /* fall through to 404 */ }
  }
  res.writeHead(404).end();
}).listen(PORT, () => console.log(`assistant on :${PORT} · control=${MODELS.control} v2=${MODELS.v2} · flag ${experiments ? 'from Flagsmith' : 'off'}`));
