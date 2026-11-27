#!/usr/bin/env node
// Plays shoppers asking the shop's AI assistant catalog questions (price, "under $100?"),
// the way the OpenTelemetry Demo's load generator plays shoppers checking out.
// Every shopper is a new identity, so Flagsmith splits them 50/50 between the models.
//
//   node scripts/ask-assistant.mjs [shoppers=300] [concurrency=2] [url=http://localhost:7088]
const N = Number(process.argv[2] || 300);
const C = Number(process.argv[3] || 2);
const BASE = process.argv[4] || 'http://localhost:7088';
const KINDS = ['price', 'under100'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const products = await (await fetch(`${BASE}/api/products`)).json();
const run = Date.now().toString(36);
let next = 0, asked = 0, correct = 0, failed = 0, ms = 0;
const t0 = Date.now();

async function shopper(i) {
  const session = `shopper-${run}-${i}`;
  const questions = Math.random() < 0.35 ? 2 : 1;
  for (let k = 0; k < questions; k++) {
    try {
      const r = await fetch(`${BASE}/api/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session, productId: pick(products).id, kind: pick(KINDS) }),
      });
      const b = await r.json();
      asked++;
      if (!r.ok) { failed++; continue; }
      if (b.correct) correct++;
      ms += b.ms;
    } catch {
      asked++; failed++;
    }
  }
}

async function worker() {
  while (next < N) {
    const i = next++;
    await shopper(i);
    if ((i + 1) % 25 === 0) {
      const ok = asked - failed;
      console.log(`${i + 1}/${N} shoppers · ${asked} questions · ${ok ? Math.round((correct / ok) * 100) : 0}% correct · avg ${ok ? (ms / ok / 1000).toFixed(2) : '-'} s · ${failed} failed · ${Math.round((Date.now() - t0) / 1000)} s`);
    }
  }
}
await Promise.all(Array.from({ length: C }, worker));
console.log(`done: ${N} shoppers, ${asked} questions, ${failed} failed (both models together; the split is in the Spanlift console)`);
