// Tests for the One Earth page's data and terrain: specs/011-one-earth WLD-001, WLD-003, WLD-005, WLD-008, WLD-016.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as W from '../apps/web/src/lib/world.ts';
import { tileOf as buildTileOf } from '../data/scripts/world-rail.mjs';
import { releaseTarget, servedPrefixes } from '../apps/web/src/lib/release.ts';
import { worldServices } from '../data/scripts/world-services.mjs';
import { readWorldServices, EMPTY_SERVICES } from '../apps/web/src/lib/services.ts';
import { analyzeLine, elevationAt } from '../packages/engine/src/index.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('WLD-003 the app finds the same engine tile for a point as the build', () => {
  for (const [lon, lat] of [[8.54, 47.378], [-104.99, 39.74], [151.2, -33.87], [0, 0], [-179.9, 84], [139.7, 35.68]]) {
    assert.deepEqual(W.tileOf(lon, lat), buildTileOf(lon, lat));
  }
  const [w, s, e, n] = W.tileBounds(134, 89, 8);
  assert.ok(w <= 8.54 && e > 8.54 && s <= 47.378 && n > 47.378);
});

test('WLD-008 the tiles around a line cover its whole path, not only its stations', () => {
  const st = [{ lon: 0.5, lat: 0.5 }, { lon: 4.0, lat: 0.5 }]; // about 390 km, across three zoom-8 tiles
  const pts = W.pathPoints(st, 20);
  assert.ok(pts.length >= 20);
  assert.deepEqual(pts[0], { lon: 0.5, lat: 0.5 });
  assert.deepEqual(pts[pts.length - 1], { lon: 4.0, lat: 0.5 });
  const keys = W.tilesNear(pts, 1);
  for (const k of ['128/127', '129/127', '130/127']) assert.ok(keys.includes(k), k);
  assert.deepEqual(keys, [...keys].sort());
  assert.deepEqual(W.pathPoints([{ lon: 1, lat: 2 }]), [{ lon: 1, lat: 2 }]);
});

const tileA = { v: 1, z: 8, x: 128, y: 127, stations: [{ id: 'n2', name: 'B', lon: 1, lat: 0.5, type: 'station' }],
  railways: [{ id: 'w9', n: 'Main', k: 'main', p: [[1.2, 0.5], [1.6, 0.5]] }, { id: 'w1', n: 'Branch', k: 'branch', p: [[0.7, 0.4], [1.0, 0.4]] }] };
const tileB = { v: 1, z: 8, x: 129, y: 127, stations: [{ id: 'n1', name: 'A', lon: 1.5, lat: 0.5, type: 'station' }],
  railways: [{ id: 'w9', n: 'Main', k: 'main', p: [[1.2, 0.5], [1.6, 0.5]] }] };

test('WLD-008 joining tiles keeps each piece once, in the same order whatever order the tiles arrive in', () => {
  const ab = W.joinTiles([tileA, tileB]), ba = W.joinTiles([tileB, tileA]);
  assert.deepEqual(ab, ba);
  assert.equal(ab.railways.length, 2);
  assert.deepEqual(ab.railways.map((r) => r.n), ['Branch', 'Main']);
  assert.deepEqual(ab.stations.map((s) => s.id), ['n1', 'n2']);
});

test('WLD-005 terrarium pixels decode to metres', () => {
  assert.equal(W.terrarium(128, 0, 0), 0);
  assert.equal(W.terrarium(129, 44, 128), 300.5);
  const t = W.decodeTerrarium(new Uint8Array([128, 0, 0, 255, 131, 232, 0, 255, 128, 100, 0, 255, 127, 255, 0, 255]), 2);
  assert.deepEqual([...t.h], [0, 1000, 100, -1]);
});

/** A terrain level whose single tile slopes from 0 m on its west edge to `rise` m on its east edge. */
function slopeLevel(z, x, y, rise, size = 64) {
  const h = new Int16Array(size * size);
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) h[r * size + c] = Math.round((rise * (c + 0.5)) / size);
  return { z, tiles: new Map([[`${x}/${y}`, { size, h }]]) };
}

test('WLD-005 the sampler reads detailed tiles first, then coarse ones, then the fallback', () => {
  const [x12, y12] = W.tileOf(8.54, 47.378, 12), [x8, y8] = W.tileOf(8.54, 47.378, 8);
  const fine = slopeLevel(12, x12, y12, 1000), coarse = { z: 8, tiles: new Map([[`${x8}/${y8}`, { size: 2, h: new Int16Array([400, 400, 400, 400]) }]]) };
  const s = W.terrainSampler([fine, coarse], -1);
  const [w, , e, n] = W.tileBounds(x12, y12, 12);
  const mid = s.at((w + e) / 2, n - 0.001);
  assert.ok(Math.abs(mid - 500) < 20, String(mid));
  assert.ok(s.at(w + 0.0001, n - 0.001) < s.at(e - 0.0001, n - 0.001));
  const [w8] = W.tileBounds(x8, y8, 8);
  assert.equal(s.at(w8 + 0.01, 47.378), 400); // outside the detailed tile, inside the coarse one
  assert.equal(s.at(-100, 40), -1);
  assert.equal(elevationAt(s, (w + e) / 2, n - 0.001), mid); // the engine reads a sampler as it reads a grid
});

test('WLD-005 WLD-001 a line on the Earth gets grades and tunnels from hosted terrain, and no riders before stage B', () => {
  const [x, y] = W.tileOf(8.54, 47.378, 8);
  const [w, s, e, n] = W.tileBounds(x, y, 8);
  const region = W.earthRegion([], [slopeLevel(8, x, y, 3000, 256)], '2026-11-30');
  assert.equal(region.places.length, 0);
  const lat = (s + n) / 2;
  const line = { name: 'Up', mode: 'reg', hw: 60, hours: 16, st: [{ name: 'West', lon: w + 0.05, lat }, { name: 'East', lon: e - 0.05, lat }] };
  const a = analyzeLine(line, region);
  assert.ok(a.segs[0].profile, 'the profile comes from the sampler');
  assert.ok(a.segs[0].climb > 2000, String(a.segs[0].climb));
  assert.ok(a.capex > 0);
  assert.ok(W.heightTerrain(region.elevation)(e - 0.01, lat) > 0.9);
});

test('WLD-016 WLD-003 the world release is served from its own prefix, and pruning keeps it', () => {
  const r = { region: 'a', regions: [{ id: 'a', name: 'A', prefix: 'data-a-1' }], world: 'data-world-20261206' };
  assert.deepEqual(releaseTarget(r, ['world', 'tiles.pmtiles']), { prefix: 'data-world-20261206', path: 'tiles.pmtiles' });
  assert.deepEqual(releaseTarget({ ...r, world: undefined }, ['world', 'tiles.pmtiles']).prefix, 'data-a-1');
  assert.deepEqual(servedPrefixes(r), ['data-a-1', 'data-world-20261206']);
  const page = readFileSync(join(root, 'apps/web/index.html'), 'utf8'), regions = readFileSync(join(root, 'apps/web/regions.html'), 'utf8');
  assert.match(page, /window\.RDS_WORLD = true/); // the home page is the Earth
  assert.match(page, /<title>Railway Development Simulator<\/title>/);
  assert.doesNotMatch(regions, /RDS_WORLD/); // the region site stays at /regions until stage B
});

test('WLD-016 a proposal opened on the Earth is fitted to its lines', () => {
  assert.equal(W.proposalBounds([]), null);
  assert.equal(W.proposalBounds([{ st: [] }]), null);
  const b = W.proposalBounds([{ st: [{ lon: 8.54, lat: 47.38, via: [[9.0, 47.5]] }, { lon: 9.53, lat: 46.85 }] }]);
  assert.ok(b[0] < 8.54 && b[2] > 9.53 && b[1] < 46.85 && b[3] > 47.5);
  assert.ok(b[2] - b[0] < 1.3);
  const one = W.proposalBounds([{ st: [{ lon: 1, lat: 2 }] }]);
  assert.deepEqual(one, [0.99, 1.99, 1.01, 2.01]);
});

test('WLD-016 the Earth keeps the base map town names as text, and the region site leaves them out', async () => {
  const { baseLayers } = await import('../apps/web/src/lib/basemap.ts');
  const all = [
    { id: 'water' },
    { id: 'places_locality', layout: { 'icon-image': 'townspot', 'icon-size': 0.7, 'text-field': 'n', 'text-font': ['Noto Sans Regular'] } },
    { id: 'pois', layout: { 'icon-image': 'x', 'text-field': 'p' } },
  ];
  const world = baseLayers(all, true);
  assert.deepEqual(world.map((l) => l.id), ['water', 'places_locality']);
  assert.deepEqual(Object.keys(world[1].layout), ['text-field', 'text-font']);
  assert.deepEqual(baseLayers(all, false).map((l) => l.id), ['water']);
});

const publicServices = (f) => JSON.parse(readFileSync(join(root, 'apps/web/public/services', f), 'utf8'));

test("WLD-017 every one of the Earth's services is drawn, with none by bus and no OpenStreetMap data among the timetables", () => {
  const raw = publicServices('services.json'), st = publicServices('stations.json');
  assert.equal(st.license, 'ODbL-1.0');
  const s = readWorldServices(raw, st);
  assert.ok(raw.lines.length > 0);
  assert.equal(s.lines.length, raw.lines.length);
  const feeds = new Set(s.feeds.map((f) => f.id));
  for (const l of s.lines) {
    assert.notEqual(l.mode, 'bus');
    assert.ok(feeds.has(l.feed), l.name);
    for (const p of l.st) assert.ok(p.name && Number.isFinite(p.lon) && Number.isFinite(p.lat), l.name);
  }
  for (const l of raw.lines) for (const p of l.st) if (st.stations[p.id]) assert.deepEqual(Object.keys(p), ['id']);
  for (const f of s.feeds) assert.ok(f.label && f.terms);
  assert.deepEqual(readWorldServices(null, st), EMPTY_SERVICES);
  assert.deepEqual(readWorldServices(raw, null), EMPTY_SERVICES);
});

test('WLD-017 joining releases leaves out buses, lines with an unknown station and projects not running today', () => {
  const line = (name, mode, ids) => ({ name, mode, hw: 30, hours: 10, feed: mode === 'bus' ? 'b' : 'r', base: { hw: 30, hours: 10 }, st: ids.map((id) => ({ id })) });
  const project = (name, status) => ({ name, status, mode: 'tram', st: [{ name: 'P', lon: 1, lat: 1 }, { name: 'Q', lon: 2, lat: 1 }] });
  const services = { built: '2026-12-01', feeds: [{ id: 'r', lines: 2 }, { id: 'b', lines: 1 }], projects: [project('Now', 'existing'), project('Later', 'proposed')],
    lines: [line('Good', 'reg', ['n1', 'n2']), line('Lost', 'reg', ['n1', 'n9']), line('Bus', 'bus', ['n1', 'n3'])] };
  const region = { osmDate: '2026-12-01', stations: [1, 2, 3].map((i) => ({ id: `n${i}`, name: `S${i}`, lon: i, lat: 0 })) };
  const w = worldServices([{ services, region }]);
  assert.deepEqual(w.services.lines.map((l) => l.name), ['Good']);
  assert.deepEqual(w.services.feeds, [{ id: 'r', lines: 1 }]);
  assert.deepEqual(w.services.projects.map((p) => p.name), ['Now']);
  assert.deepEqual(w.stations.stations, { n1: ['S1', 1, 0], n2: ['S2', 2, 0] });
  assert.throws(() => worldServices([{ services, region }, { services, region }]), /two inputs/);
});

test("WLD-017 the control for today's services is never ticked while it is disabled", () => {
  const app = readFileSync(join(root, 'apps/web/src/App.tsx'), 'utf8');
  assert.match(app, /checked=\{existingOn && services\.lines\.length > 0\}.*disabled=\{!services\.lines\.length\}/);
});
