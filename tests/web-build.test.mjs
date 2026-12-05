// Checks on the built web app in apps/web/dist. `npm run check` (and CI) builds it before the tests run.
// Run `npm run build:web` first when running `npm test` on its own; without a build these tests are skipped
// locally and fail in CI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../apps/web/dist', import.meta.url));
const built = existsSync(join(dist, 'index.html'));
if (!built && process.env.CI) throw new Error('apps/web/dist is missing: run npm run build:web before the tests');
const opts = { skip: built ? false : 'apps/web/dist not built (run npm run build:web)' };

// Region data and tiles are copied in by the deploy, not built; they are binary and checked by the data tests.
const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  if (statSync(p).isDirectory()) return relative(dist, p) === 'data' ? [] : walk(p);
  return [p];
});
const textFiles = () => walk(dist).filter((f) => /\.(html|m?js|css|json|map|txt)$/.test(f));

test('WEB-001 the build is static files with relative asset paths', opts, () => {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  assert.match(html, /src="\.\/assets\/[^"]+\.js"/);
  assert.doesNotMatch(html, /(src|href)="\/(?!\/)/, 'absolute paths break on a GitHub Pages project path');
  assert.ok(existsSync(join(dist, 'fonts', 'Noto Sans Regular', '0-255.pbf')), 'map fonts are self-hosted');
});

test('WEB-003 the build contains no volunteer-run tile, API or data hosts', opts, () => {
  const banned = /([a-z0-9-]+\.)*openrailwaymap\.org|tile\.openstreetmap\.org|tile\.osm\.org|api\.openstreetmap\.org|overpass-api\.de/i;
  const hits = textFiles().filter((f) => banned.test(readFileSync(f, 'utf8'))).map((f) => relative(dist, f));
  assert.deepEqual(hits, []);
});

test('WEB-003 the map style loads glyphs and data tiles from the site itself', opts, () => {
  const js = walk(dist).filter((f) => /\.m?js$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
  assert.doesNotMatch(js, /fonts\.googleapis|fonts\.gstatic|protomaps\.github\.io/);
  // WEB-002, decision 0067: the only outside tile host is Protomaps' API, for the basemap alone
  const hosts = new Set([...js.matchAll(/https:\/\/([a-z0-9.-]*tiles?[a-z0-9.-]*|api\.[a-z0-9.-]+)\//gi)].map((m) => m[1].toLowerCase()));
  // WEB-018, decision 0068: and the terrain hosts, Mapterhorn and AWS Terrain Tiles' public bucket
  assert.deepEqual([...hosts].filter((h) => !['api.protomaps.com', 'tiles.mapterhorn.com', 'elevation-tiles-prod.s3.amazonaws.com'].includes(h)), []);
});

test('WEB-013 the app JavaScript is under 1.5 MB gzipped', opts, () => {
  const total = walk(dist).filter((f) => /\.m?js$/.test(f)).reduce((n, f) => n + gzipSync(readFileSync(f)).length, 0);
  assert.ok(total < 1.5e6, `${(total / 1e6).toFixed(2)} MB gzipped`);
});
