// Builds the single-file prototype: inlines prototype/src/engine.js into prototype/src/app.html.
// Usage: node scripts/build.mjs          writes prototype/index.html
//        node scripts/build.mjs --check  fails if prototype/index.html is out of date
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const app = readFileSync(root + 'prototype/src/app.html', 'utf8');
const engine = readFileSync(root + 'prototype/src/engine.js', 'utf8');
if (!app.includes('/*ENGINE*/')) throw new Error('app.html is missing the /*ENGINE*/ marker');
const out = app.replace('/*ENGINE*/', () => engine);
const target = root + 'prototype/index.html';
if (process.argv.includes('--check')) {
  if (!existsSync(target) || readFileSync(target, 'utf8') !== out) {
    console.error('prototype/index.html is out of date. Run: npm run build');
    process.exit(1);
  }
  console.log('prototype/index.html is up to date');
} else {
  writeFileSync(target, out);
  console.log('Wrote prototype/index.html');
}
