// Decision log checks (spec 010).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadRecords, parseRecord, outputs, dir, root, PHASES, STATUSES } from '../scripts/decisions.mjs';

const records = loadRecords();
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const knownReqs = new Set(walk(join(root, 'specs'))
  .filter((f) => f.endsWith('spec.md') && !f.includes('_templates'))
  .flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/^### ([A-Z]+-\d{3}) /gm)].map((m) => m[1])));
const specNumbers = new Set(readdirSync(join(root, 'specs')).map((f) => /^(\d{3})-/.exec(f)?.[1]).filter(Boolean));

test('DEC-001 records are numbered from 0001 without gaps and have valid front matter', () => {
  assert.ok(records.length > 0);
  assert.deepEqual(records.map((r) => r.num), records.map((_, i) => String(i + 1).padStart(4, '0')));
  const phases = new Set(PHASES.map(([k]) => k));
  const bad = [];
  for (const r of records) {
    bad.push(...r.problems);
    for (const key of ['title', 'date', 'status', 'phase', 'source', 'requirements', 'specs', 'prs']) {
      if (!r.fields.includes(key)) bad.push(`${r.file}: missing ${key}`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date ?? '')) bad.push(`${r.file}: date must be YYYY-MM-DD`);
    if (!STATUSES.includes(r.status)) bad.push(`${r.file}: unknown status ${r.status}`);
    if (!phases.has(r.phase)) bad.push(`${r.file}: unknown phase ${r.phase}`);
    if (!['repo', 'chat'].includes(r.source)) bad.push(`${r.file}: source must be repo or chat`);
    if ((r.status === 'Proposed') !== (r.phase === 'future')) bad.push(`${r.file}: only Proposed records use phase future`);
    if ((r.status === 'Superseded') !== Boolean(r.supersededBy)) bad.push(`${r.file}: superseded-by goes with status Superseded`);
  }
  assert.deepEqual(bad, []);
});

test('DEC-001 the parser reports a malformed record', () => {
  const r = parseRecord('---\ntitle: X\nnot a field\n---\n\n## Question\n\nQ\n', '12-x.md');
  assert.ok(r.problems.some((p) => p.includes('NNNN-slug')));
  assert.ok(r.problems.some((p) => p.includes('bad front matter')));
});

test('DEC-002 records have Question, Options and Consequences with valid outcomes', () => {
  const bad = [];
  for (const r of records) {
    const want = ['Question', 'Options', 'Consequences'];
    const order = r.headings.filter((h) => want.includes(h));
    if (order.join() !== want.join()) bad.push(`${r.file}: sections must be ${want.join(', ')} in order`);
    if (!r.options.length) bad.push(`${r.file}: no options`);
    const has = (o) => r.options.some((x) => x.outcome === o);
    if (r.status !== 'Proposed' && (!has('Chosen') || has('Open'))) bad.push(`${r.file}: a decided record needs a Chosen option and no Open one`);
    if (r.status === 'Proposed' && has('Chosen')) bad.push(`${r.file}: a Proposed record has no Chosen option`);
  }
  assert.deepEqual(bad, []);
  const r = parseRecord('---\ntitle: X\n---\n\n## Options\n\n- **Maybe:** a\n', '0001-x.md');
  assert.ok(r.problems.some((p) => p.includes('bad option line')));
});

test('DEC-003 requirements, specs, pull requests and replacements that records name exist', () => {
  const nums = new Set(records.map((r) => r.num));
  const bad = [];
  for (const r of records) {
    for (const id of r.requirements) if (!knownReqs.has(id)) bad.push(`${r.file}: unknown requirement ${id}`);
    for (const n of r.specs) if (!specNumbers.has(n)) bad.push(`${r.file}: unknown spec ${n}`);
    for (const p of r.prs) if (!/^[1-9]\d*$/.test(p)) bad.push(`${r.file}: bad pull request number ${p}`);
    if (r.supersededBy && (!nums.has(r.supersededBy) || r.supersededBy <= r.num)) bad.push(`${r.file}: superseded-by must name a later record`);
  }
  assert.deepEqual(bad, []);
});

test('DEC-004 the generated index and map are up to date and deterministic', () => {
  const a = outputs(records);
  const b = outputs(loadRecords());
  assert.deepEqual(a, b);
  for (const [f, text] of Object.entries(a)) {
    assert.ok(existsSync(join(dir, f)), `docs/decisions/${f} is missing. Run: npm run decisions`);
    assert.equal(readFileSync(join(dir, f), 'utf8'), text, `docs/decisions/${f} is out of date. Run: npm run decisions`);
  }
  for (const r of records) assert.ok(a['README.md'].includes(`](${r.file})`), `index links ${r.file}`);
  const svg = a['map.svg'];
  assert.equal((svg.match(/<circle /g) ?? []).length, records.length);
  assert.match(svg, /prefers-color-scheme: dark/);
});
