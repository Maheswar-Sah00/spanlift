#!/usr/bin/env node
// Creates an experiment on self-hosted Flagsmith through the Admin API: the flag
// (if missing), one metric per event the bridge derives from spans, a hypothesis,
// and a 50/50 split. Idempotent for flags and metrics; creates a new experiment
// only if none is running for the flag.
//
//   node scripts/setup-experiment.mjs                  checkout_v2 (reads ../.env)
//   node scripts/setup-experiment.mjs assistant_model  the AI assistant's model

import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const envFile = process.env.SPANLIFT_ENV_FILE ? pathToFileURL(process.env.SPANLIFT_ENV_FILE) : new URL('../.env', import.meta.url);
const env = Object.fromEntries(
  readFileSync(envFile, 'utf8')
    .split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const API = process.env.FLAGSMITH_API || env.FLAGSMITH_API;
const TOKEN = process.env.FLAGSMITH_ADMIN_TOKEN || env.FLAGSMITH_ADMIN_TOKEN;
const ENV_KEY = process.env.FLAGSMITH_ENV_KEY || env.FLAGSMITH_ENV_KEY;
const PROJECT = process.env.FLAGSMITH_PROJECT || env.FLAGSMITH_PROJECT;
async function call(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Token ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}
const list = (r) => (Array.isArray(r) ? r : r?.results || []);

const SPECS = {
  checkout_v2: {
    name: 'Checkout v2: price lock',
    hypothesis: 'Re-checking live prices before charging protects revenue per order, without slowing checkout or losing orders.',
    metrics: [
      // First metric is the primary one in Flagsmith's UI.
      { name: 'Revenue per order', event: 'order.revenue', aggregation: 'sum', direction: 'up', expected: 'increase',
        description: 'Sum of demo.order.amount on successful PlaceOrder spans' },
      { name: 'Checkout latency (ms)', event: 'checkout.latency_ms', aggregation: 'mean', direction: 'down', expected: 'not_increase',
        description: 'Duration of the checkout PlaceOrder server span' },
      { name: 'Orders completed', event: 'order.completed', aggregation: 'occurrence', direction: 'up', expected: 'not_decrease',
        description: 'PlaceOrder span finished without error' },
      { name: 'Orders failed', event: 'order.failed', aggregation: 'occurrence', direction: 'down', expected: 'not_increase',
        description: 'PlaceOrder span finished with an error status' },
    ],
  },
  assistant_model: {
    name: 'Shop assistant: 3x smaller model',
    hypothesis: 'A model three times smaller answers shoppers faster, without getting more answers wrong or failing more often.',
    metrics: [
      { name: 'Answer time (ms)', event: 'assistant.answer_ms', aggregation: 'mean', direction: 'down', expected: 'decrease',
        description: 'Duration of the GenAI `chat <model>` span (OpenLLMetry)' },
      { name: 'Correct answers', event: 'assistant.correct', aggregation: 'mean', direction: 'up', expected: 'not_decrease',
        description: 'Share of catalog questions answered correctly (app.answer.correct on the request span)' },
      { name: 'Failed answers', event: 'assistant.failed', aggregation: 'occurrence', direction: 'down', expected: 'not_increase',
        description: 'Request span finished with an error status' },
    ],
  },
};
const FLAG = process.argv[2] || 'checkout_v2';
const SPEC = SPECS[FLAG];
if (!SPEC) throw new Error(`unknown experiment ${FLAG}; known: ${Object.keys(SPECS).join(', ')}`);
const METRICS = SPEC.metrics;

let feature = list(await call('GET', `/projects/${PROJECT}/features/?search=${FLAG}`)).find((f) => f.name === FLAG);
if (!feature) {
  await call('POST', `/projects/${PROJECT}/features/`, {
    name: FLAG, type: 'MULTIVARIATE', initial_value: 'control', default_enabled: true,
    description: `Experiment flag created by Spanlift's setup script (${SPEC.name})`,
    multivariate_options: [{ type: 'unicode', string_value: 'v2', default_percentage_allocation: 0 }],
  });
  feature = list(await call('GET', `/projects/${PROJECT}/features/?search=${FLAG}`)).find((f) => f.name === FLAG);
  console.log(`flag created: ${FLAG} (#${feature.id})`);
}
let v2 = feature.multivariate_options.find((o) => o.key === 'v2');
if (!v2) {
  // The variant key can only be set with a full PUT that includes `feature` (a PATCH returns 500).
  const opt = feature.multivariate_options.find((o) => o.string_value === 'v2');
  if (!opt) throw new Error('multivariate option "v2" not found');
  v2 = await call('PUT', `/projects/${PROJECT}/features/${feature.id}/mv-options/${opt.id}/`, { ...opt, key: 'v2', feature: feature.id });
  console.log('variant key set: v2');
}

const existing = list(await call('GET', `/environments/${ENV_KEY}/experiment-metrics/`));
const metricIds = [];
for (const m of METRICS) {
  let found = existing.find((e) => e.name === m.name);
  if (!found) {
    found = await call('POST', `/environments/${ENV_KEY}/experiment-metrics/`, {
      name: m.name, description: m.description, aggregation: m.aggregation, direction: m.direction,
      definition: { version: 1, event: m.event },
    });
    console.log(`metric created: ${m.name} (${m.event}, ${m.aggregation})`);
  }
  metricIds.push({ metric: found.id, expected_direction: m.expected });
}

const experiments = list(await call('GET', `/environments/${ENV_KEY}/experiments/`));
const running = experiments.find((e) => e.feature === feature.id && ['running', 'created', 'paused'].includes(String(e.status).toLowerCase()));
if (running) {
  console.log(`experiment already exists: #${running.id} ${running.name} (${running.status})`);
} else {
  const exp = await call('POST', `/environments/${ENV_KEY}/experiments/`, {
    feature: feature.id,
    name: SPEC.name,
    hypothesis: SPEC.hypothesis,
    metrics: metricIds,
    experiment_rollout: {
      enabled: true,
      rollout_percentage: 100,
      feature_state_value: { type: 'string', value: 'control' },
      multivariate_feature_state_values: [{ multivariate_feature_option: v2.id, percentage_allocation: 50 }],
    },
  });
  console.log(`experiment created: #${exp.id} ${exp.name} (${exp.status})`);
  if (String(exp.status).toLowerCase() === 'created') {
    const started = await call('POST', `/environments/${ENV_KEY}/experiments/${exp.id}/start/`);
    console.log(`experiment started: ${started.status}`);
  }
}
