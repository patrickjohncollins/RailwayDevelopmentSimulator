// Tests for the world railway build: specs/011-one-earth WLD-003 and WLD-005.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tileOf, splitByTile, createWorld, worldKind, osmId, TILE_ZOOM } from '../data/scripts/world-rail.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('WLD-003 points map to their zoom-8 Web Mercator tile', () => {
  assert.equal(TILE_ZOOM, 8);
  assert.deepEqual(tileOf(0.001, 0.001), [128, 127]);
  assert.deepEqual(tileOf(-0.001, -0.001), [127, 128]);
  assert.deepEqual(tileOf(8.54, 47.378), [134, 89]); // Zürich
  assert.deepEqual(tileOf(-104.99, 39.74), [53, 97]); // Denver
  assert.deepEqual(tileOf(180, 89.9), [255, 0]); // clamped to the grid
});

test('WLD-003 a railway crossing a tile edge is in both tiles, and its pieces keep every point', () => {
  // 0.7° east of 0° to 2.1° east crosses the edges at 1.40625° (tile 129 to 130) once.
  const line = [[0.7, 0.5], [1.2, 0.5], [1.6, 0.5], [2.1, 0.5]];
  const parts = splitByTile(line);
  assert.deepEqual([...parts.keys()].sort(), ['128/127', '129/127']);
  assert.deepEqual(parts.get('128/127'), [[[0.7, 0.5], [1.2, 0.5], [1.6, 0.5]]]);
  assert.deepEqual(parts.get('129/127'), [[[1.2, 0.5], [1.6, 0.5], [2.1, 0.5]]]);
  const kept = new Set([...parts.values()].flat(2).map(String));
  for (const p of line) assert.ok(kept.has(String(p)));
});

test('WLD-003 a line that leaves a tile and comes back gives two pieces there', () => {
  const parts = splitByTile([[1.0, 0.5], [1.2, 0.5], [1.6, 0.5], [2.0, 0.5], [1.6, 0.6], [1.2, 0.6], [1.0, 0.6]]);
  assert.equal(parts.get('128/127').length, 2);
});

test('WLD-005 OpenStreetMap ids are unique on Earth and kinds follow DATA-009', () => {
  assert.equal(osmId({ '@type': 'way', '@id': 42 }), 'w42');
  assert.equal(osmId({ '@type': 'node', '@id': 7 }), 'n7');
  assert.equal(worldKind({ railway: 'rail', usage: 'main' }), 'main');
  assert.equal(worldKind({ railway: 'rail', service: 'yard' }), 'siding');
  assert.equal(worldKind({ railway: 'funicular' }), 'cable');
  assert.equal(worldKind({ aerialway: 'gondola' }), 'cable');
  assert.equal(worldKind({ aerialway: 'chair_lift' }), null);
});

test('WLD-003 stations lie in exactly one tile, sidings stay off the engine tiles and appear on the map from zoom 12', () => {
  const w = createWorld();
  const way = (id, tags, coords) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: { '@type': 'way', '@id': id, ...tags } });
  w.add({ type: 'Feature', geometry: { type: 'Point', coordinates: [1.40625, 0.5] }, properties: { '@type': 'node', '@id': 1, railway: 'station', name: 'Edge' } });
  const siding = w.add(way(2, { railway: 'rail', service: 'siding' }, [[0.7, 0.5], [2.1, 0.5]]));
  const main = w.add(way(3, { railway: 'rail', usage: 'main', name: 'Main' }, [[0.7, 0.5], [2.1, 0.5]]));
  assert.equal(w.add(way(4, { aerialway: 'chair_lift' }, [[0.7, 0.5], [0.8, 0.6]])), null);
  const keys = w.finish();
  assert.deepEqual(keys, ['128/127', '129/127']);
  assert.equal(keys.reduce((n, k) => n + w.tiles.get(k).stations.length, 0), 1);
  for (const k of keys) assert.deepEqual(w.tiles.get(k).railways.map((r) => r.id), ['w3']);
  assert.deepEqual(siding.rail.tippecanoe, { minzoom: 12 });
  assert.equal(main.rail.tippecanoe, undefined); // WLD-003: main lines from zoom 2
});

test('WLD-003 each kind of railway first appears at its own zoom, main lines from the lowest', () => {
  const w = createWorld();
  const way = (id, tags) => w.add({ type: 'Feature', geometry: { type: 'LineString', coordinates: [[8, 47], [8.1, 47.1]] }, properties: { '@type': 'way', '@id': id, ...tags } });
  const z = (f) => f.rail.tippecanoe?.minzoom ?? 2;
  assert.equal(z(way(1, { railway: 'rail', usage: 'main' })), 2);
  assert.equal(z(way(2, { railway: 'rail', usage: 'branch' })), 7);
  assert.equal(z(way(3, { railway: 'rail' })), 7);
  assert.equal(z(way(4, { railway: 'tram' })), 9);
  assert.equal(z(way(5, { railway: 'abandoned' })), 11);
  assert.equal(z(way(6, { railway: 'razed' })), 11);
  assert.equal(z(way(7, { railway: 'platform' })), 11);
  assert.equal(z(way(8, { railway: 'rail', service: 'yard' })), 12);
});

test('WLD-003 the converter writes map features and one JSON file per engine tile', () => {
  const dir = mkdtempSync(join(tmpdir(), 'world-'));
  const out = execFileSync(process.execPath, [join(root, 'data/scripts/world-rail.mjs'), join(root, 'tests/fixtures/osm-sample.geojsonseq'), dir], { encoding: 'utf8' });
  assert.match(out, /engine tiles at zoom 8/);
  const files = readdirSync(join(dir, 'tiles'), { recursive: true }).filter((f) => f.endsWith('.json'));
  assert.ok(files.length > 0);
  for (const f of files) {
    const t = JSON.parse(readFileSync(join(dir, 'tiles', f), 'utf8'));
    assert.equal(t.z, 8);
    assert.equal(`${t.x}/${t.y}.json`, f);
    for (const r of t.railways) assert.match(r.id, /^w\d+$/);
  }
  assert.ok(readFileSync(join(dir, 'rail.geojsonseq'), 'utf8').length > 0);
});
