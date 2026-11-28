// Builds the single-file prototype (WEB-009): strips the types from the TypeScript engine and the
// Colorado region, and inlines them into prototype/src/app.html at the /*ENGINE*/ marker.
// Usage: node scripts/build.mjs          writes prototype/index.html
//        node scripts/build.mjs --check  fails if prototype/index.html is out of date
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');

// Turn an ES module into plain script text: drop import lines, and "export" keywords and re-exports.
function asScript(path) {
  return stripTypeScriptTypes(read(path), { mode: 'strip' })
    .replace(/^import\b[^;]*;\s*$/gm, '')
    .replace(/^export\s*\{[^}]*\}\s*from\s*[^;]*;\s*$/gm, '')
    .replace(/^export\s+(?=(const|function|class|let)\b)/gm, '');
}

const engine = [
  '// Generated from packages/engine/src by scripts/build.mjs. Do not edit here.',
  'const { COLORADO, RANGES: COLORADO_RANGES } = (() => {',
  asScript('packages/engine/src/regions/colorado.ts'),
  'return { COLORADO, RANGES };',
  '})();',
  asScript('packages/engine/src/index.ts'),
].join('\n');

const app = read('prototype/src/app.html');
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
