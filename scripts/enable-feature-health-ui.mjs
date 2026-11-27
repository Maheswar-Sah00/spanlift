#!/usr/bin/env node
// Shows Feature Health in a self-hosted Flagsmith dashboard.
//
// Flagsmith's dashboard reads its own UI flags from a Flagsmith environment
// ("Flagsmith on Flagsmith"); on a self-hosted install none is configured, so the
// `feature_health` UI flag is off and Unhealthy badges stay hidden even though the
// API stores the events. This script adds an archived `feature_health` flag (on) to
// your project and writes the environment's client key to .env.
// Then restart Flagsmith with infra/flagsmith.ui-flags.yml layered on:
//
//   node scripts/enable-feature-health-ui.mjs
//   docker compose -p spanlift --env-file .env -f infra/flagsmith.compose.yml -f infra/flagsmith.ui-flags.yml up -d flagsmith
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const envPath = process.env.SPANLIFT_ENV_FILE ? pathToFileURL(process.env.SPANLIFT_ENV_FILE) : new URL('../.env', import.meta.url);
const raw = readFileSync(envPath, 'utf8');
const env = Object.fromEntries(raw.split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const API = env.FLAGSMITH_API;
const H = { Authorization: `Token ${env.FLAGSMITH_ADMIN_TOKEN}`, 'Content-Type': 'application/json' };
async function call(method, path, body) {
  const res = await fetch(`${API}${path}`, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
const list = (r) => (Array.isArray(r) ? r : r?.results || []);
// Self-hosted without a licence allows one project, so the UI flag lives in the shop's
// project, archived so it stays out of the Features list (archived flags are still served).
const project = { id: Number(env.FLAGSMITH_PROJECT) };
const environment = { api_key: env.FLAGSMITH_ENV_KEY };
let feature = list(await call('GET', `/projects/${project.id}/features/?search=feature_health&is_archived=true`)).find((f) => f.name === 'feature_health')
  || list(await call('GET', `/projects/${project.id}/features/?search=feature_health`)).find((f) => f.name === 'feature_health');
if (!feature) {
  feature = await call('POST', `/projects/${project.id}/features/`, { name: 'feature_health', default_enabled: true, description: 'Dashboard UI flag (Flagsmith on Flagsmith): shows Feature Health badges. Archived to keep it out of the list.' });
  console.log('feature created: feature_health (on)');
}
const states = list(await call('GET', `/environments/${environment.api_key}/featurestates/?feature=${feature.id}`));
for (const st of states.filter((x) => !x.feature_segment && !x.identity && !x.enabled)) {
  await call('PATCH', `/environments/${environment.api_key}/featurestates/${st.id}/`, { enabled: true });
  console.log('feature_health switched on');
}
if (!feature.is_archived) {
  await call('PATCH', `/projects/${project.id}/features/${feature.id}/`, { is_archived: true });
  console.log('feature_health archived (hidden from the Features list)');
}
const served = await (await fetch(`${API}/flags/`, { headers: { 'X-Environment-Key': environment.api_key } })).json();
const fh = served.find((f) => f.feature?.name === 'feature_health');
console.log('served to the dashboard:', fh ? `enabled=${fh.enabled}` : 'NOT served');

const line = `FLAGSMITH_ON_FLAGSMITH_API_KEY=${environment.api_key}`;
const next = /^FLAGSMITH_ON_FLAGSMITH_API_KEY=.*$/m.test(raw) ? raw.replace(/^FLAGSMITH_ON_FLAGSMITH_API_KEY=.*$/m, line) : `${raw.replace(/\n?$/, '\n')}${line}\n`;
writeFileSync(envPath, next);
console.log('wrote FLAGSMITH_ON_FLAGSMITH_API_KEY to .env');
