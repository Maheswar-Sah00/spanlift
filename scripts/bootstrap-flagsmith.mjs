#!/usr/bin/env node
// Sets up a fresh self-hosted Flagsmith for Spanlift and writes ../.env:
// an admin account, organisation, project, environment, server-side key, and the
// Experimentation warehouse (Flagsmith's own Postgres). Safe to run again: it reuses
// whatever already exists.
//
//   node scripts/bootstrap-flagsmith.mjs [http://localhost:8000]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const BASE = (process.argv[2] || process.env.FLAGSMITH_URL || 'http://localhost:8000').replace(/\/$/, '');
const API = `${BASE}/api/v1`;
import { pathToFileURL } from 'node:url';
// SPANLIFT_ENV_FILE lets you bootstrap a second instance without touching ./.env.
const envPath = process.env.SPANLIFT_ENV_FILE ? pathToFileURL(process.env.SPANLIFT_ENV_FILE) : new URL('../.env', import.meta.url);
const pwPath = new URL(`${envPath.href}.admin-pw`.replace(/\.env\.admin-pw$/, '.admin-pw'));
const EMAIL = 'admin@spanlift.local';
const env = existsSync(envPath)
  ? Object.fromEntries(readFileSync(envPath, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]))
  : {};

let token = null;
async function call(method, path, body, auth = true) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && token ? { Authorization: `Token ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 300)}`), { status: res.status });
  return text ? JSON.parse(text) : null;
}
const list = (r) => (Array.isArray(r) ? r : r?.results || []);

// 0. Wait for Flagsmith (migrations take a minute on first start).
for (let i = 0; ; i++) {
  try { if ((await fetch(`${BASE}/health/liveness/`)).ok) break; } catch {}
  if (i > 90) throw new Error(`Flagsmith did not come up at ${BASE}`);
  if (i % 10 === 0) console.log('waiting for Flagsmith...');
  await new Promise((r) => setTimeout(r, 2000));
}

// 1. Admin account: reuse the token in .env, else log in, else sign up (first user only).
if (env.FLAGSMITH_ADMIN_TOKEN) {
  token = env.FLAGSMITH_ADMIN_TOKEN;
  try { await call('GET', '/auth/users/me/'); } catch { token = null; }
}
if (!token) {
  const password = existsSync(pwPath) ? readFileSync(pwPath, 'utf8').trim() : randomBytes(18).toString('base64url');
  try {
    token = (await call('POST', '/auth/login/', { email: EMAIL, password }, false)).key;
  } catch {
    const created = await call('POST', '/auth/users/', { email: EMAIL, password, re_password: password, first_name: 'Spanlift', last_name: 'Admin' }, false);
    token = created.key || (await call('POST', '/auth/login/', { email: EMAIL, password }, false)).key;
    console.log(`admin created: ${EMAIL} (password in .admin-pw)`);
  }
  writeFileSync(pwPath, password + '\n');
}

// 2. Organisation, project, environment.
let org = list(await call('GET', '/organisations/')).find((o) => o.name === 'Spanlift Demo') || list(await call('GET', '/organisations/'))[0];
if (!org) { org = await call('POST', '/organisations/', { name: 'Spanlift Demo' }); console.log('organisation created'); }
let project = list(await call('GET', `/projects/?organisation=${org.id}`)).find((p) => p.name === 'Astronomy Shop');
if (!project) { project = await call('POST', '/projects/', { name: 'Astronomy Shop', organisation: org.id }); console.log('project created: Astronomy Shop'); }
let environment = list(await call('GET', `/environments/?project=${project.id}`)).find((e) => e.name === 'Production');
if (!environment) { environment = await call('POST', '/environments/', { name: 'Production', project: project.id }); console.log('environment created: Production'); }

// 3. Server-side key (local evaluation in the shop's services).
let serverKey = list(await call('GET', `/environments/${environment.api_key}/api-keys/`)).find((k) => k.active !== false && k.key)?.key;
if (!serverKey) { serverKey = (await call('POST', `/environments/${environment.api_key}/api-keys/`, { name: 'spanlift' })).key; console.log('server-side key created'); }

// 4. Experimentation warehouse: Flagsmith's own Postgres ("flagsmith" would mean Cloud ClickHouse).
const warehouses = list(await call('GET', `/environments/${environment.api_key}/warehouse-connections/`));
if (!warehouses.length) {
  await call('POST', `/environments/${environment.api_key}/warehouse-connections/`, { name: 'Flagsmith database', warehouse_type: 'postgres', config: { source: 'flagsmith_database' } });
  console.log('warehouse connected: Flagsmith database (postgres)');
}

// 5. .env (keeps any other lines already there).
const values = {
  FLAGSMITH_API: `${API}`,
  FLAGSMITH_ADMIN_TOKEN: token,
  FLAGSMITH_ORG: String(org.id),
  FLAGSMITH_PROJECT: String(project.id),
  FLAGSMITH_ENV_KEY: environment.api_key,
  FLAGSMITH_SERVER_KEY: serverKey,
};
let text = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
for (const [k, v] of Object.entries(values)) {
  const line = `${k}=${v}`;
  text = new RegExp(`^${k}=.*$`, 'm').test(text) ? text.replace(new RegExp(`^${k}=.*$`, 'm'), line) : `${text.replace(/\n?$/, '\n')}${line}\n`;
}
writeFileSync(envPath, text.replace(/^\n/, ''));
console.log(`ready: org #${org.id}, project #${project.id}, environment ${environment.api_key}; wrote .env`);
