// Enforces the link between specs and tests described in specs/README.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

const specFiles = walk(join(root, 'specs')).filter((f) => f.endsWith('spec.md') && !f.includes('_templates'));
const reqs = [];
for (const file of specFiles) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((l, i) => {
    const m = /^### ([A-Z]+-\d{3}) (.+)$/.exec(l);
    if (!m) return;
    const s = /^Status: (Draft|Accepted|Implemented|Retired) · Verification: (test|manual|review)$/.exec(lines[i + 1] ?? '');
    reqs.push({ id: m[1], file, status: s?.[1], verification: s?.[2], line: i + 1 });
  });
}
const testText = walk(join(root, 'tests'))
  .filter((f) => f.endsWith('.mjs') && !f.endsWith('traceability.test.mjs'))
  .map((f) => readFileSync(f, 'utf8')).join('\n');

test('specs contain requirements', () => {
  assert.ok(reqs.length > 0);
});

test('every requirement has a valid status line', () => {
  const bad = reqs.filter((r) => !r.status).map((r) => `${r.id} (${r.file}:${r.line})`);
  assert.deepEqual(bad, [], 'expected "Status: <Draft|Accepted|Implemented|Retired> · Verification: <test|manual|review>" under the heading');
});

test('requirement IDs are unique', () => {
  const ids = reqs.map((r) => r.id);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});

test('every implemented, test-verified requirement is named in a test', () => {
  const missing = reqs.filter((r) => r.status === 'Implemented' && r.verification === 'test' && !testText.includes(r.id)).map((r) => r.id);
  assert.deepEqual(missing, []);
});

test('every requirement ID named in a test exists in a spec', () => {
  const known = new Set(reqs.map((r) => r.id));
  const named = new Set(testText.match(/\b(?:SIM|MAP|SHR|DATA|WEB|SVC|CAL|UI|DEC|KB|WLD)-\d{3}\b/g) ?? []);
  assert.deepEqual([...named].filter((id) => !known.has(id)), []);
});
