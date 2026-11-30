// Tests for the knowledge base (spec 009): the article files in knowledge/ and the DOM-free parser and helpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parseMarkdown, parseInline, plain, linkTarget } from '../apps/web/src/lib/markdown.ts';
import { checkArticle, parseArticle, articleForMode, articleForWarning, articleForFarebox, LICENCE, sourceUrl } from '../apps/web/src/lib/knowledge.ts';
import { segmentWarnings } from '../apps/web/src/lib/preview.ts';
import { MODES } from '../packages/engine/src/index.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const kbDir = join(root, 'knowledge');
const files = readdirSync(kbDir).filter((f) => f.endsWith('.md') && f !== 'README.md');
const raw = Object.fromEntries(files.map((f) => [f.slice(0, -3), readFileSync(join(kbDir, f), 'utf8')]));
const articles = Object.entries(raw).map(([id, r]) => parseArticle(id, r));
const specIds = new Set(readdirSync(join(root, 'specs'), { withFileTypes: true }).filter((d) => d.isDirectory() && /^\d{3}-/.test(d.name))
  .flatMap((d) => [...readFileSync(join(root, 'specs', d.name, 'spec.md'), 'utf8').matchAll(/^### ([A-Z]+-\d{3}) /gm)].map((m) => m[1])));

test('KB-001 KB-002 KB-004 every article has valid front matter, cited sources, known requirements and fits the size limit', () => {
  assert.ok(files.length >= 6, 'the research articles are present');
  for (const [id, r] of Object.entries(raw)) assert.deepEqual(checkArticle(id, r, specIds), [], `knowledge/${id}.md`);
});

test('KB-001 KB-002 KB-004 the checks catch bad articles', () => {
  const ok = '---\ntitle: T\nsummary: S\nmodes: reg\nrequirements: SIM-002\nupdated: 2026-11-28\n---\n\nText.\n\n## Sources\n\n- [a](https://a.example)\n- [b](https://b.example)\n';
  assert.deepEqual(checkArticle('ok', ok, specIds), []);
  assert.ok(checkArticle('Bad_Id', ok, specIds).some((e) => e.includes('lower-case')));
  const unknown = ['SIM', '999'].join('-'); // built at run time so the traceability check does not read it as a real ID
  assert.ok(checkArticle('x', ok.replace('SIM-002', unknown), specIds).some((e) => e.includes(unknown)));
  assert.ok(checkArticle('x', ok.replace('modes: reg', 'modes: ferry'), specIds).some((e) => e.includes('unknown mode ferry')));
  assert.ok(checkArticle('x', ok.replace('- [b](https://b.example)\n', ''), specIds).some((e) => e.includes('at least 2')));
  assert.ok(checkArticle('x', ok.replace('## Sources', '## References'), specIds).some((e) => e.includes('Sources')));
  assert.ok(checkArticle('x', ok + '\n## After\n\nMore.\n', specIds).some((e) => e.includes('last section')));
  assert.ok(checkArticle('x', ok.replace('updated: 2026-11-28\n', ''), specIds).some((e) => e.includes('updated')));
  assert.ok(checkArticle('x', ok + 'x'.repeat(40_001), specIds).some((e) => e.includes('larger')));
});

test('KB-004 every mode of SIM-002 is covered by at least one article', () => {
  for (const m of Object.keys(MODES)) assert.ok(articles.some((a) => a.modes.includes(m)), m);
});

test('KB-003 articles are CC BY-SA 4.0, stated in the contributor guide and linked to their source file', () => {
  const guide = readFileSync(join(kbDir, 'README.md'), 'utf8');
  assert.match(guide, /CC BY-SA 4\.0/);
  assert.equal(LICENCE.name, 'CC BY-SA 4.0');
  assert.match(sourceUrl('high-speed-rail'), /^https:\/\/github\.com\/.+\/knowledge\/high-speed-rail\.md$/);
});

test('KB-005 the renderer keeps to its subset and shows anything else as text', () => {
  const b = parseMarkdown('## Head\n\nA **bold** and *italic* `code` [site](https://example.org) [next](kb:ridership).\n\n- one\n- two\n\n1. first\n2. second\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n<script>alert(1)</script>\n\n# Top heading');
  assert.deepEqual(b.map((x) => x.t), ['h', 'p', 'ul', 'ol', 'table', 'p', 'p']);
  const p = b[1].c;
  assert.deepEqual(p.map((x) => x.t), ['text', 'b', 'text', 'i', 'text', 'code', 'text', 'a', 'text', 'a', 'text']);
  assert.deepEqual([p[7].href, p[7].kb, p[9].href, p[9].kb], ['https://example.org', false, 'ridership', true]);
  assert.equal(plain(b[5].c), '<script>alert(1)</script>', 'raw HTML stays text');
  assert.equal(plain(b[6].c), '# Top heading', 'a level-1 heading is not in the subset');
  assert.equal(b[4].rows.length, 1);
});

test('KB-005 only https and kb: links are links; others show as their text', () => {
  for (const bad of ['javascript:alert(1)', 'http://example.org', 'data:text/html,x', '/relative', 'kb:Bad Id', 'kb:../x']) {
    assert.equal(linkTarget(bad), null, bad);
    const c = parseInline(`[click](${bad})`);
    assert.ok(c.every((x) => x.t !== 'a'), bad);
    assert.match(plain(c), /click/, 'the link text stays readable');
  }
});

test('KB-005 every article parses, and every kb: link in an article points to an article', () => {
  const ids = new Set(articles.map((a) => a.id));
  const walk = (c) => c.flatMap((x) => (x.t === 'a' ? [x, ...walk(x.c)] : x.t === 'b' || x.t === 'i' ? walk(x.c) : []));
  for (const a of articles) {
    assert.ok(a.blocks.some((b) => b.t === 'h' && plain(b.c) === 'Sources'), a.id);
    const inl = a.blocks.flatMap((b) => (b.t === 'h' || b.t === 'p' ? [b.c] : b.t === 'table' ? [...b.head, ...b.rows.flat()] : b.items));
    for (const l of inl.flatMap(walk).filter((x) => x.kb)) assert.ok(ids.has(l.href), `${a.id} links to kb:${l.href}`);
  }
});

test('KB-007 a regional segment that breaks the grade limit links to the mountain railways article', () => {
  const seg = { d: 10, len: 11, m: 0.5, ex: 0, urb: 0, climb: 600, grade: 0.055, tunnel: 3.2, cost: 400, time: 9, v: 100 };
  const [w] = segmentWarnings(seg, { name: 'A', lon: -105.9, lat: 39.6 }, { name: 'B', lon: -105.8, lat: 39.6 }, 'reg');
  assert.match(w, /limit/);
  assert.equal(articleForWarning(articles, w, 'reg')?.id, 'mountain-railways');
  assert.equal(articleForWarning(articles, 'Stations 120 m apart, tram minimum 300 m', 'tram')?.id, 'trams-and-light-rail');
});

test('KB-007 mode buttons and farebox recovery link to the right articles', () => {
  assert.deepEqual(['hsr', 'reg', 'tram'].map((m) => articleForMode(articles, m)?.id), ['high-speed-rail', 'regional-rail', 'trams-and-light-rail']);
  assert.equal(articleForFarebox(articles)?.id, 'regional-rail');
});
