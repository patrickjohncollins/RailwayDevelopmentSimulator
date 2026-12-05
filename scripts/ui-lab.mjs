// Builds the interface prototypes in prototype/ui-lab (decision 0067). Each page in prototype/ui-lab/src gets the
// engine and the Colorado sketch region inlined at /*ENGINE*/ and the shared helpers at /*KIT*/, so every page is
// one self-contained file that opens from disk, from a pull request preview or as a published artifact.
// Usage: node scripts/ui-lab.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');
function asScript(path) {
  return stripTypeScriptTypes(read(path), { mode: 'strip' })
    .replace(/^import\b[^;]*;\s*$/gm, '')
    .replace(/^export\s*\{[^}]*\}\s*from\s*[^;]*;\s*$/gm, '')
    .replace(/^export\s+(?=(const|function|class|let)\b)/gm, '');
}
const engine = [
  '// Generated from packages/engine/src by scripts/ui-lab.mjs. Do not edit here.',
  'const { COLORADO, RANGES: COLORADO_RANGES } = (() => {',
  asScript('packages/engine/src/regions/colorado.ts'),
  'return { COLORADO, RANGES };',
  '})();',
  asScript('packages/engine/src/index.ts'),
].join('\n');
const kit = read('prototype/ui-lab/src/kit.js');
for (const f of readdirSync(root + 'prototype/ui-lab/src').filter((f) => f.endsWith('.html'))) {
  const html = read('prototype/ui-lab/src/' + f).replace('/*ENGINE*/', () => engine).replace('/*KIT*/', () => kit);
  writeFileSync(root + 'prototype/ui-lab/' + f, html);
  console.log('Wrote prototype/ui-lab/' + f);
}
