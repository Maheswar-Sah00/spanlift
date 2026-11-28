// spanlift gate: ask Flagsmith (through the gate's rules) whether the variant may ship.
// Exit codes: 0 ship/done, 1 refuse, 2 wait, 70 error (64 usage).

import { parseArgs } from 'node:util';
import { appendFileSync } from 'node:fs';
import { Gate } from '../gate.js';
import { colorEnabled, palette, parseDuration, hms, humanDuration } from './term.js';
import { markdownSummary } from './story.js';

export const EXIT = { ship: 0, done: 0, refuse: 1, wait: 2, error: 70, usage: 64 };

const OPTIONS = {
  flag: { type: 'string' },
  variant: { type: 'string' },
  json: { type: 'boolean' },
  wait: { type: 'boolean' },
  timeout: { type: 'string' },
  interval: { type: 'string' },
  summary: { type: 'string' },
  approve: { type: 'boolean' },
  'keep-control': { type: 'boolean' },
  as: { type: 'string' },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Network failures, rate limits and 5xx are worth retrying while waiting; 4xx (bad token, wrong key) is not.
const transient = (err) => !err.status || err.status === 429 || err.status >= 500;

export async function runGate(argv, { env = process.env, stdout = process.stdout, stderr = process.stderr } = {}) {
  const { values } = parseArgs({ args: argv, options: OPTIONS, strict: true, allowPositionals: false });
  const c = palette(colorEnabled(stdout, env));
  const e = palette(colorEnabled(stderr, env));
  const envKey = env.FLAGSMITH_ENV_KEY;
  // Error messages from the Admin API include request paths, which contain the environment key.
  const redact = (s) => (envKey ? String(s).split(envKey).join('***') : String(s));
  const summarize = (text) => { if (values.summary) appendFileSync(values.summary, text); };

  const timeoutMs = parseDuration(values.timeout ?? '30m');
  const intervalMs = Math.max(10, parseDuration(values.interval ?? '30s'));

  if (!env.FLAGSMITH_ADMIN_TOKEN || !envKey) {
    stderr.write(`${e.red('spanlift gate needs FLAGSMITH_ADMIN_TOKEN and FLAGSMITH_ENV_KEY')} (and FLAGSMITH_API unless Flagsmith is on http://localhost:8000/api/v1).\n`);
    summarize('### Spanlift gate: ERROR\n\nFLAGSMITH_ADMIN_TOKEN and FLAGSMITH_ENV_KEY are not set.\n');
    return EXIT.error;
  }

  const gate = new Gate({
    api: env.FLAGSMITH_API || 'http://localhost:8000/api/v1',
    adminToken: env.FLAGSMITH_ADMIN_TOKEN,
    environmentKey: envKey,
    flag: values.flag || env.SPANLIFT_FLAG || 'checkout_v2',
    variant: values.variant || env.SPANLIFT_VARIANT || 'v2',
  });
  const icon = { pass: c.green('✔'), fail: c.red('✘'), wait: c.yellow('…') };

  try {
    if (values.approve || values['keep-control']) {
      const result = await gate.approve({ choice: values.approve ? 'variant' : 'control', approver: values.as });
      stdout.write(`Rolled out "${result.expected}" (approved by ${result.approver}).\n`);
      stdout.write(`Verified on ${result.verification.matching}/${result.verification.samples} fresh identities${result.verification.ok ? '' : ` — MISMATCH, saw ${result.verification.seen.join(', ')}`}.\n`);
      return result.verification.ok ? 0 : 3;
    }

    const deadline = Date.now() + timeoutMs;
    let v;
    for (;;) {
      try {
        v = await gate.check();
      } catch (err) {
        if (!values.wait || !transient(err) || Date.now() + intervalMs > deadline) throw err;
        stderr.write(`  ${hms(Date.now())}  ${e.yellow('RETRY')}    ${redact(err.message)}\n`);
        await sleep(intervalMs);
        continue;
      }
      if (!values.wait || v.decision !== 'wait') break;
      const left = deadline - Date.now();
      if (left <= 0) {
        stderr.write(`  ${hms(Date.now())}  ${e.yellow('TIMEOUT')}  still waiting after ${humanDuration(timeoutMs)}\n`);
        break;
      }
      const why = v.checks.find((x) => x.status !== 'pass')?.label || 'waiting for Flagsmith';
      stderr.write(`  ${hms(Date.now())}  ${e.yellow('WAIT')}     ${why}  ${e.gray(`(next check in ${humanDuration(Math.min(intervalMs, left))}, ${humanDuration(left)} left)`)}\n`);
      await sleep(Math.min(intervalMs, left));
    }

    if (values.json) stdout.write(`${JSON.stringify(v, null, 2)}\n`);
    else {
      stdout.write(`\n  ${c.bold(v.experiment?.name || 'no experiment')}  (${v.experiment?.feature || ''})\n`);
      for (const x of v.checks) stdout.write(`  ${icon[x.status] || ' '} ${x.label}\n`);
      const word = {
        ship: c.green(`SHIP: ${v.variant} cleared`), refuse: c.red('REFUSED'), wait: c.yellow('WAIT'), done: 'DONE',
      }[v.decision] || c.red(String(v.decision).toUpperCase());
      stdout.write(`\n  Gate: ${word}\n\n`);
    }
    summarize(markdownSummary(v));
    return EXIT[v.decision] ?? EXIT.error;
  } catch (err) {
    const msg = redact(err.message);
    stderr.write(`${e.red(msg)}\n`);
    summarize(`### Spanlift gate: ${err.status === 409 ? 'REFUSED' : 'ERROR'}\n\n${msg}\n`);
    return err.status === 409 ? EXIT.refuse : EXIT.error;
  }
}
