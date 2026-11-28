#!/usr/bin/env node
// spanlift: the command line for Spanlift. `spanlift help` lists the commands.
//
// spanlift gate                          check the running experiment; exit 1 if refused, 2 if waiting
// spanlift gate --approve --as <name>    roll out the variant (refused in code unless the gate cleared it)
// spanlift gate --keep-control --as <name>
//
// Env: FLAGSMITH_API (admin API, e.g. http://localhost:8000/api/v1), FLAGSMITH_ADMIN_TOKEN,
//      FLAGSMITH_ENV_KEY, SPANLIFT_FLAG (default checkout_v2), SPANLIFT_VARIANT (default v2)
import { readFileSync } from 'node:fs';

const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

const HELP = `spanlift ${version}: OpenTelemetry traces in, Flagsmith experiment verdicts out.

Usage
  spanlift status [--url URL] [--flag F] [--json]   every experiment at a glance
  spanlift watch [--url URL] [--flag F]             live gate and checkouts (Ctrl-C exits)
  spanlift gate [--flag F] [--variant V] [--json] [--wait [--timeout 30m]] [--summary FILE]
                                                    may the variant ship? For CI.
  spanlift gate --approve --as NAME                 roll out the variant (refused unless cleared)
  spanlift gate --keep-control --as NAME            end the experiment, keep control
  spanlift bridge [--config spanlift.yaml] [--port 7070] [--otlp-port 4318]
                                                    run the bridge
  spanlift init                                     write a starter spanlift.yaml here
  spanlift demo up|status|down                      the full Docker demo (repo checkout)
  spanlift help | --version

Gate exit codes
  0 cleared (or already decided)  1 refused  2 still waiting  70 error

Environment
  SPANLIFT_URL           the bridge's console (default http://127.0.0.1:7077)
  FLAGSMITH_API          Flagsmith Admin API (default http://localhost:8000/api/v1)
  FLAGSMITH_ADMIN_TOKEN  admin API token, for gate and bridge
  FLAGSMITH_ENV_KEY      the environment's server-side key, for gate and bridge
  NO_COLOR               plain output

Examples
  spanlift status
  spanlift watch --flag checkout_v2
  spanlift gate --wait --timeout 30m && ./deploy.sh
  npx github:Maheswar-Sah00/spanlift status
`;

const USAGE = {
  gate: 'spanlift gate [--flag F] [--variant V] [--json] [--wait [--timeout 30m] [--interval 30s]] [--summary FILE]\n       spanlift gate --approve | --keep-control --as NAME',
  status: 'spanlift status [--url http://127.0.0.1:7077] [--flag F] [--json]',
  watch: 'spanlift watch [--url http://127.0.0.1:7077] [--flag F] [--event EVENT]',
  bridge: 'spanlift bridge [--config spanlift.yaml] [--port 7070] [--otlp-port 4318]',
  init: 'spanlift init',
  demo: 'spanlift demo up|status|down',
};

const COMMANDS = {
  gate: async (a) => (await import('../src/cli/gate.js')).runGate(a),
  status: async (a) => (await import('../src/cli/status.js')).runStatus(a),
  watch: async (a) => (await import('../src/cli/watch.js')).runWatch(a),
  bridge: async (a) => (await import('../src/cli/bridge.js')).runBridge(a),
  init: async (a) => (await import('../src/cli/init.js')).runInit(a),
  demo: async (a) => (await import('../src/cli/demo.js')).runDemo(a),
};

// Exit once everything written so far has been flushed (pipes on Windows are asynchronous).
const exit = (code) => process.stdout.write('', () => process.stderr.write('', () => process.exit(code)));

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === '--version' || cmd === '-v' || cmd === 'version') {
  process.stdout.write(`${version}\n`);
} else if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
  const topic = rest[0];
  process.stdout.write(USAGE[topic] ? `usage: ${USAGE[topic]}\n` : HELP);
} else if (!COMMANDS[cmd]) {
  process.stderr.write(`spanlift: unknown command "${cmd}"\n\n${HELP}`);
  exit(64);
} else if (rest.includes('--help') || rest.includes('-h')) {
  process.stdout.write(`usage: ${USAGE[cmd]}\n`);
} else {
  try {
    const code = await COMMANDS[cmd](rest);
    if (code != null) exit(code); // `bridge` returns null and keeps serving
  } catch (err) {
    if (err.usage || String(err.code).startsWith('ERR_PARSE_ARGS')) {
      process.stderr.write(`spanlift ${cmd}: ${err.message}\nusage: ${USAGE[cmd]}\n`);
      exit(64);
    } else {
      process.stderr.write(`spanlift ${cmd}: ${err.message}\n`);
      exit(70);
    }
  }
}
