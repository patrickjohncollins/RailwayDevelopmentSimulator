// Merging specs and documentation pull requests on green CI (spec 010 DEC-007).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classifyFiles, decide, pathProblem, HOLD_LABEL } from '../scripts/auto-merge.mjs';

const root = join(import.meta.dirname, '..');
const f = (filename, extra = {}) => ({ filename, status: 'modified', ...extra });
const repo = 'owner/repo';
const run = { event: 'pull_request', conclusion: 'success', head_sha: 'abc' };
const pr = (over = {}) => ({
  state: 'open', draft: false, changed_files: 1, labels: [],
  head: { sha: 'abc', repo: { full_name: repo } }, base: { ref: 'main' }, ...over,
});
const go = (files, prOver = {}, runOver = {}) =>
  decide({ run: { ...run, ...runOver }, pr: pr({ changed_files: files.length, ...prOver }), files, repo, defaultBranch: 'main' });

test('DEC-007 specs, docs, knowledge and Markdown count as documentation', () => {
  for (const p of ['specs/010-decision-log/spec.md', 'docs/decisions/map.svg', 'docs/img/shot.png', 'knowledge/tramways.md', 'README.md', 'data/README.md', 'apps/web/NOTES.MD']) {
    assert.equal(pathProblem(p), null, p);
  }
});

test('DEC-007 code, data, configuration, workflows and the project rules do not', () => {
  for (const p of ['scripts/auto-merge.mjs', 'packages/engine/src/index.ts', 'package.json', 'package-lock.json', 'data/curated/colorado.json',
    'docs/tool.js', 'specs/check.mjs', 'knowledge/index.json', '.github/workflows/ci.yml', '.github/PULL_REQUEST_TEMPLATE.md',
    'AGENTS.md', 'CLAUDE.md', 'specs/000-constitution.md', 'docs/../package.json', '', 'docs/x.md.ts']) {
    assert.notEqual(pathProblem(p), null, p);
  }
});

test('DEC-007 one code file among many docs files keeps the pull request for review', () => {
  const files = [f('specs/005-web-app/spec.md'), f('docs/decisions/0034-x.md'), f('knowledge/a.md'), f('apps/web/src/App.tsx')];
  const r = classifyFiles(files, files.length);
  assert.equal(r.docsOnly, false);
  assert.deepEqual(r.problems, ['apps/web/src/App.tsx: not documentation']);
  assert.equal(classifyFiles(files.slice(0, 3), 3).docsOnly, true);
});

test('DEC-007 renaming or deleting code is not a docs change', () => {
  assert.equal(classifyFiles([f('docs/engine.md', { status: 'renamed', previous_filename: 'packages/engine/src/engine.ts' })], 1).docsOnly, false);
  assert.equal(classifyFiles([f('packages/engine/src/engine.ts', { status: 'removed' })], 1).docsOnly, false);
  assert.equal(classifyFiles([f('docs/new.md', { status: 'renamed', previous_filename: 'docs/old.md' })], 1).docsOnly, true);
});

test('DEC-007 an empty, incomplete or oversized file list is not trusted', () => {
  assert.equal(classifyFiles([], 0).docsOnly, false);
  assert.equal(classifyFiles([f('docs/a.md')], 2).docsOnly, false);
  assert.equal(classifyFiles(Array.from({ length: 3000 }, (_, i) => f(`docs/${i}.md`)), 3000).docsOnly, false);
});

test('DEC-007 merges only an open, ready, same-repository pull request on the commit CI passed', () => {
  const docs = [f('docs/a.md')];
  assert.deepEqual(go(docs), { merge: true, reasons: [] });
  assert.equal(go(docs, {}, { conclusion: 'failure' }).merge, false);
  assert.equal(go(docs, {}, { event: 'push' }).merge, false);
  assert.equal(go(docs, { draft: true }).merge, false);
  assert.equal(go(docs, { state: 'closed' }).merge, false);
  assert.equal(go(docs, { head: { sha: 'abc', repo: { full_name: 'someone/fork' } } }).merge, false);
  assert.equal(go(docs, { head: { sha: 'def', repo: { full_name: repo } } }).merge, false);
  assert.equal(go(docs, { base: { ref: 'other' } }).merge, false);
  assert.equal(go(docs, { labels: [{ name: HOLD_LABEL }] }).merge, false);
  assert.equal(go([f('docs/a.md'), f('src/a.ts')]).merge, false);
});

test('DEC-007 the workflow runs from the default branch and never checks out pull request code', () => {
  const yml = readFileSync(join(root, '.github/workflows/merge-docs.yml'), 'utf8');
  const code = yml.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.match(code, /workflow_run:\s*\n\s*workflows: \[CI\]/);
  assert.doesNotMatch(code, /pull_request_target|head_sha|head_branch|head\.ref|npm (ci|install)/);
  assert.match(code, /ref: \$\{\{ github\.event\.repository\.default_branch \}\}/);
  assert.match(code, /run: node scripts\/auto-merge\.mjs/);
  const merge = readFileSync(join(root, 'scripts/auto-merge.mjs'), 'utf8');
  assert.match(merge, /sha: run\.head_sha/);
  assert.doesNotMatch(merge, /child_process|execSync|spawn/);
});
