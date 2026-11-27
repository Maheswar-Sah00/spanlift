#!/usr/bin/env node
// Builds the always-on public page: the real console in replay mode (site/index.html),
// playing the frames in site/replay/ recorded by scripts/record-replay.mjs.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('bridge/console/index.html', root), 'utf8')
  .replace('</head>', '<script>window.SPANLIFT_REPLAY = "replay/";</script>\n</head>');
mkdirSync(new URL('site/', root), { recursive: true });
writeFileSync(new URL('site/index.html', root), html);
writeFileSync(new URL('site/.nojekyll', root), '');
// The console's illustrations (bridge/console/art/) travel with the page.
const art = new URL('bridge/console/art/', root);
if (existsSync(art)) {
  mkdirSync(new URL('site/art/', root), { recursive: true });
  for (const f of readdirSync(art)) if (/\.(jpe?g|png|webp)$/.test(f)) copyFileSync(new URL(f, art), new URL(`site/art/${f}`, root));
}
for (const f of ['checkout_v2', 'assistant_model']) {
  if (!existsSync(new URL(`site/replay/${f}.json`, root))) console.warn(`missing site/replay/${f}.json: run scripts/record-replay.mjs first`);
}
console.log('built site/index.html (replay mode)');
