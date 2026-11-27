#!/usr/bin/env node
// Records what the live console sees, once a second, for the always-on replay page.
// Every frame is the bridge's real /api/state; nothing is generated.
//
//   node scripts/record-replay.mjs [seconds=120] [console=http://127.0.0.1:7077]
import { mkdirSync, writeFileSync } from 'node:fs';

const SECONDS = Number(process.argv[2] || 120);
const BASE = process.argv[3] || 'http://127.0.0.1:7077';
const out = new URL('../site/replay/', import.meta.url);
mkdirSync(out, { recursive: true });

const first = await (await fetch(`${BASE}/api/state`)).json();
const flags = (first.experiments || []).map((e) => e.flag);
const recordedAt = new Date().toISOString();
const frames = Object.fromEntries(flags.map((f) => [f, []]));

for (let t = 0; t < SECONDS; t++) {
  const started = Date.now();
  await Promise.all(flags.map(async (flag) => {
    const s = await (await fetch(`${BASE}/api/state?flag=${flag}`)).json();
    s.feed = (s.feed || []).filter((o) => o.flag === flag).slice(-30); // enough for the river
    s.flags = { [flag]: s.flags?.[flag] || {} };
    delete s.shopUrl; delete s.assistantUrl; delete s.gateLog;
    s.gateLog = [];
    frames[flag].push(s);
  }));
  if ((t + 1) % 20 === 0) console.log(`${t + 1}/${SECONDS} s`);
  await new Promise((r) => setTimeout(r, Math.max(0, 1000 - (Date.now() - started))));
}
for (const flag of flags) {
  writeFileSync(new URL(`${flag}.json`, out), JSON.stringify({ recordedAt, source: BASE, frames: frames[flag] }));
  console.log(`site/replay/${flag}.json: ${frames[flag].length} frames`);
}
