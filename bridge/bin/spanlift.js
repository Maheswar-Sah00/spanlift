#!/usr/bin/env node
// spanlift gate                          check the running experiment; exit 1 if refused, 2 if waiting
// spanlift gate --approve --as <name>    roll out the variant (refused in code unless the gate cleared it)
// spanlift gate --keep-control --as <name>
//
// Env: FLAGSMITH_API (admin API, e.g. http://localhost:8000/api/v1), FLAGSMITH_ADMIN_TOKEN,
//      FLAGSMITH_ENV_KEY, SPANLIFT_FLAG (default checkout_v2), SPANLIFT_VARIANT (default v2)
import { Gate } from '../src/gate.js';

const args = process.argv.slice(2);
const flagArg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
if (args[0] !== 'gate') {
  console.log('usage: spanlift gate [--approve | --keep-control] [--as <name>] [--json]');
  process.exit(64);
}
const gate = new Gate({
  api: process.env.FLAGSMITH_API || 'http://localhost:8000/api/v1',
  adminToken: process.env.FLAGSMITH_ADMIN_TOKEN,
  environmentKey: process.env.FLAGSMITH_ENV_KEY,
  flag: process.env.SPANLIFT_FLAG || 'checkout_v2',
  variant: process.env.SPANLIFT_VARIANT || 'v2',
});
const icon = { pass: '\x1b[32m✔\x1b[0m', fail: '\x1b[31m✘\x1b[0m', wait: '\x1b[33m…\x1b[0m' };

try {
  if (args.includes('--approve') || args.includes('--keep-control')) {
    const result = await gate.approve({ choice: args.includes('--approve') ? 'variant' : 'control', approver: flagArg('--as') });
    console.log(`Rolled out "${result.expected}" (approved by ${result.approver}).`);
    console.log(`Verified on ${result.verification.matching}/${result.verification.samples} fresh identities${result.verification.ok ? '' : ` — MISMATCH, saw ${result.verification.seen.join(', ')}`}.`);
    process.exit(result.verification.ok ? 0 : 3);
  }
  const v = await gate.check();
  if (args.includes('--json')) { console.log(JSON.stringify(v, null, 2)); }
  else {
    console.log(`\n  ${v.experiment?.name || 'no experiment'}  (${v.experiment?.feature || ''})`);
    for (const c of v.checks) console.log(`  ${icon[c.status] || ' '} ${c.label}`);
    const word = { ship: '\x1b[32mSHIP: v2 cleared\x1b[0m', refuse: '\x1b[31mREFUSED\x1b[0m', wait: '\x1b[33mWAIT\x1b[0m', done: 'DONE' }[v.decision];
    console.log(`\n  Gate: ${word}\n`);
  }
  process.exit({ ship: 0, done: 0, refuse: 1, wait: 2 }[v.decision] ?? 1);
} catch (err) {
  console.error(`\x1b[31m${err.message}\x1b[0m`);
  process.exit(err.status === 409 ? 1 : 70);
}
