// spanlift bridge: run the bridge server (OTLP receiver on :4318, console API on :7070)
// with a given spanlift.yaml. The server itself is ../server.js; this only checks the
// config first so mistakes read as one clear line, not a stack trace.

import { parseArgs } from 'node:util';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { compileConfig } from '../mapper.js';

export const EX_CONFIG = 78;

function port(value, name) {
  if (value == null) return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 65535) throw Object.assign(new Error(`--${name} must be a port number (got "${value}")`), { usage: true });
  return String(n);
}

export async function runBridge(argv, { env = process.env, cwd = process.cwd(), stdout = process.stdout, stderr = process.stderr } = {}) {
  const { values } = parseArgs({
    args: argv, strict: true, allowPositionals: false,
    options: { config: { type: 'string', short: 'c' }, port: { type: 'string' }, 'otlp-port': { type: 'string' } },
  });
  const apiPort = port(values.port, 'port');
  const otlpPort = port(values['otlp-port'], 'otlp-port');
  const local = resolve(cwd, 'spanlift.yaml');
  const bundled = fileURLToPath(new URL('../../spanlift.yaml', import.meta.url));
  const config = values.config ? resolve(cwd, values.config) : existsSync(local) ? local : bundled;

  if (!existsSync(config)) {
    stderr.write(`No config at ${config}. Create one with: spanlift init\n`);
    return EX_CONFIG;
  }
  try {
    const cfg = compileConfig(YAML.parse(readFileSync(config, 'utf8')));
    stdout.write(`spanlift bridge: ${config} (${cfg.experiments.size} experiment flag${cfg.experiments.size === 1 ? '' : 's'}, ${cfg.metrics.length} metrics)\n`);
  } catch (err) {
    stderr.write(`${config}: ${err.message}\n`);
    return EX_CONFIG;
  }
  if (!env.FLAGSMITH_ENV_KEY) {
    stderr.write('Set FLAGSMITH_ENV_KEY to the Flagsmith environment\'s server-side key (events are sent with it).\n'
      + 'Optional: FLAGSMITH_EVENTS_URL (default http://localhost:8000/api/v1/events), FLAGSMITH_API and FLAGSMITH_ADMIN_TOKEN for the gate.\n');
    return EX_CONFIG;
  }
  if (!env.FLAGSMITH_ADMIN_TOKEN) stdout.write('spanlift bridge: FLAGSMITH_ADMIN_TOKEN is not set, so the gate is off. Events still flow to Flagsmith.\n');

  env.SPANLIFT_CONFIG = config;
  if (apiPort) env.API_PORT = apiPort;
  if (otlpPort) env.OTLP_PORT = otlpPort;
  await import('../server.js'); // reads the environment above at import time and keeps running
  return null;
}
