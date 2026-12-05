// Tests for the web app's pure modules: WEB-007 snapping, WEB-011 share links, SHR-005 drafts, WEB-012 undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snap } from '../apps/web/src/lib/snap.ts';
import { proposalHash, proposalFromHash } from '../apps/web/src/lib/share.ts';
import { start, push, undo, redo, LIMIT } from '../apps/web/src/lib/history.ts';
import { DRAFT_NAMES, draftProposal } from '../apps/web/src/lib/drafts.ts';
import * as B from '../apps/web/src/lib/bends.ts';
import { stationKind, stationTitle } from '../apps/web/src/lib/labels.ts';
import * as E from '../packages/engine/src/index.ts';

const c = (name, x, y, id) => ({ station: { id, name, lon: x / 100, lat: y / 100 }, x, y });
const base = { click: { x: 100, y: 100, lon: -105.12345678, lat: 39.98765432 }, nearestPlaceName: 'Boulder', freeStopCount: 2 };

test('WEB-007 snapping prefers OSM stations, then towns, then proposal stations, else a free stop', () => {
  const osm = [c('Union Station', 110, 100, 'node/1')], towns = [c('Denver', 101, 100, 'node/2')], prop = [c('Stop', 100, 100)];
  assert.equal(snap({ ...base, osmStations: osm, towns, proposalStations: prop }).kind, 'osm-station');
  assert.equal(snap({ ...base, osmStations: osm, towns, proposalStations: prop }).station.id, 'node/1', 'keeps the OSM id');
  assert.equal(snap({ ...base, osmStations: [c('Far', 130, 100)], towns, proposalStations: prop }).kind, 'town');
  assert.equal(snap({ ...base, osmStations: [], towns: [], proposalStations: prop }).kind, 'proposal');
  const free = snap({ ...base, osmStations: [c('Far', 115, 100)], towns: [], proposalStations: [] });
  assert.equal(free.kind, 'free');
  assert.equal(free.station.name, 'Boulder stop 3');
  assert.deepEqual([free.station.lon, free.station.lat], [-105.12346, 39.98765]);
  assert.equal(snap({ ...base, osmStations: [c('Edge', 114, 100)], towns: [], proposalStations: [] }).kind, 'osm-station', '14 px is inside');
});

test('WEB-011 a proposal round-trips through a #p= share link, and bad links are ignored', () => {
  const p = { name: 'Cañon link', author: 'A', lines: [{ name: 'L', mode: 'reg', hw: 30, hours: 18, color: '', st: [{ id: undefined, name: 'a', lon: -105, lat: 39 }, { id: undefined, name: 'b', lon: -104, lat: 39 }] }], comments: [] };
  const h = proposalHash(p);
  assert.ok(h.startsWith('#p='));
  assert.deepEqual(proposalFromHash(h), p);
  assert.equal(proposalFromHash('#p=not-base64!!'), null);
  assert.equal(proposalFromHash('#about'), null);
});

test('SHR-005 SHR-001 the Colorado draft opens from the proposal list and runs in the engine, and an old share code with a scenario still loads', () => {
  assert.deepEqual(DRAFT_NAMES, ['Colorado statewide network']);
  DRAFT_NAMES.forEach((_, i) => {
    const p = draftProposal(i, E.COLORADO);
    assert.ok(p.lines.length >= 2 && p.lines.every((l) => l.st.length >= 2));
    assert.equal('scen' in p, false);
    assert.ok(E.network(p.lines, {}, E.COLORADO).total > 0, p.name);
  });
  const old = { name: 'Old', author: 'A', scen: 'i70', lines: [{ name: 'L', mode: 'reg', hw: 30, hours: 18, st: [{ name: 'a', lon: -105, lat: 39 }, { name: 'b', lon: -104, lat: 39 }] }], comments: [] };
  const back = proposalFromHash('#p=' + encodeURIComponent(E.encodeProposal(old)));
  assert.equal(back.name, 'Old');
  assert.equal(back.lines.length, 1);
  assert.equal('scen' in back, false);
});

test('WEB-012 undo and redo keep the last 50 edits', () => {
  let h = start(0);
  for (let i = 1; i <= 60; i++) h = push(h, i);
  assert.equal(h.past.length, LIMIT);
  h = undo(undo(h));
  assert.equal(h.present, 58);
  h = redo(h);
  assert.equal(h.present, 59);
  h = push(h, 100);
  assert.deepEqual(h.future, [], 'a new edit clears redo');
  let u = h;
  for (let i = 0; i < 80; i++) u = undo(u);
  assert.equal(u.present, 10, 'cannot undo past the limit');
});

test('WEB-016 bend points are added on the nearest piece, moved, removed, and kept when a station moves', () => {
  const line = { name: 'L', mode: 'reg', hw: 30, hours: 18, st: [{ name: 'A', lon: 0, lat: 0 }, { name: 'B', lon: 1, lat: 0 }] };
  let r = B.addBend(line, 0, { lon: 0.5, lat: 0.2 });
  assert.equal(r.bi, 0);
  r = B.addBend(r.line, 0, { lon: 0.8, lat: 0.1 }); // nearer the second piece, from the first bend to B
  assert.equal(r.bi, 1);
  assert.deepEqual(r.line.st[0].via, [[0.5, 0.2], [0.8, 0.1]]);
  assert.equal(line.st[0].via, undefined, 'the original line is not changed');
  assert.deepEqual(B.linePath(r.line.st), [[0, 0], [0.5, 0.2], [0.8, 0.1], [1, 0]]);
  const moved = B.moveBend(r.line, 0, 1, { lon: 0.7, lat: -0.1 });
  assert.deepEqual(moved.st[0].via, [[0.5, 0.2], [0.7, -0.1]]);
  const gone = B.removeBend(B.removeBend(moved, 0, 0), 0, 0);
  assert.equal('via' in gone.st[0], false, 'no empty via is left behind');
  const ms = B.moveStation(r.line, 0, { name: 'A2', lon: 0.01, lat: 0 });
  assert.equal(ms.st[0].name, 'A2');
  assert.deepEqual(ms.st[0].via, r.line.st[0].via);
});

test('WEB-016 inserting a station splits the bend points, and removing the last station drops its bends', () => {
  const line = { name: 'L', mode: 'reg', hw: 30, hours: 18, st: [{ name: 'A', lon: 0, lat: 0, via: [[0.25, 0.1], [0.5, 0.1], [0.75, 0.1]] }, { name: 'B', lon: 1, lat: 0 }] };
  const ins = B.insertStation(line, 0, { name: 'M', lon: 0.6, lat: 0.1 });
  assert.deepEqual(ins.st.map((s) => s.name), ['A', 'M', 'B']);
  assert.deepEqual(ins.st[0].via, [[0.25, 0.1], [0.5, 0.1]]);
  assert.deepEqual(ins.st[1].via, [[0.75, 0.1]]);
  const cut = B.removeLastStation(ins);
  assert.deepEqual(cut.st.map((s) => s.name), ['A', 'M']);
  assert.equal(cut.st[1].via, undefined);
  assert.deepEqual(cut.st[0].via, [[0.25, 0.1], [0.5, 0.1]]);
});

test('WEB-016 bend points survive a #p= link', () => {
  const p = { name: 'P', author: '', comments: [], lines: [{ name: 'L', mode: 'reg', hw: 30, hours: 18, color: '', st: [{ name: 'A', lon: -105, lat: 39.7, via: [[-105.3, 39.8]] }, { name: 'B', lon: -106, lat: 39.6 }] }] };
  assert.deepEqual(proposalFromHash(proposalHash(p)).lines[0].st[0].via, [[-105.3, 39.8]]);
});

test('WEB-006 station tooltips use the name and plain words for the kind, not the data source', () => {
  assert.equal(stationKind('station'), 'Railway station');
  assert.equal(stationKind('halt'), 'Halt (small station)');
  assert.equal(stationKind('tram_stop'), 'Tram stop');
  assert.equal(stationKind(undefined), 'Station');
  assert.equal(stationTitle('Union Station'), 'Union Station');
  assert.equal(stationTitle('  '), 'Unnamed station');
  for (const k of ['station', 'halt', 'tram_stop', 'x']) assert.doesNotMatch(stationKind(k), /OpenStreetMap|_/);
});

test('WEB-017 population spikes are clusters of columns, one per 20,000 people, on a fixed scale', async () => {
  const S = await import('../apps/web/src/lib/spikes.ts');
  assert.ok(Math.abs(S.metresPerPixel(0, 0) - 78271.517) < 0.01, '512-pixel tiles at zoom 0 on the equator');
  assert.ok(Math.abs(S.metresPerPixel(8, 60) - S.metresPerPixel(8, 0) / 2) < 1e-9);

  // Heights: 2.5 px per 1,000 people, full columns of 20,000 people, the rest in one shorter column.
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  assert.deepEqual(S.clusterHeights(0), []);
  assert.ok(near(S.clusterHeights(5078)[0], 5078 * 50 / 20000) && S.clusterHeights(5078).length === 1, 'Breckenridge is one column of about 13 px');
  const den = S.clusterHeights(715522);
  assert.equal(den.length, 36, 'Denver is a cluster of 36 columns');
  assert.ok(den.slice(0, 35).every((h) => h === 50), 'full columns are 50 px');
  assert.ok(near(den.reduce((a, b) => a + b, 0), 715522 * 50 / 20000), 'heights add up to the population');
  assert.ok(Math.max(...den) < 4 * S.clusterHeights(5078)[0], 'no column is more than four times Breckenridge');
  const big = S.clusterHeights(8800000);
  assert.equal(big.length, 61, 'capped at 61 columns');
  assert.ok(near(big[0], 8800000 / 61 * 50 / 20000) && big.every((h) => near(h, big[0])), 'above the cap each column stands for more people');

  // Layout: centre first, then whole hexagonal rings, 1 apart.
  const offs = S.hexOffsets(61);
  assert.deepEqual(offs[0], [0, 0]);
  const keys = new Set(offs.map(([x, y]) => `${x.toFixed(6)},${y.toFixed(6)}`));
  assert.equal(keys.size, 61, 'no two columns share a position');
  const dist = ([x, y]) => Math.hypot(x, y);
  assert.ok(offs.slice(1, 7).every((o) => near(dist(o), 1)), 'first ring touches the centre');
  for (let i = 0; i < 61; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(offs[i][0] - offs[j][0], offs[i][1] - offs[j][1]) > 1 - 1e-9, 'columns at least one spacing apart');
  assert.ok(Math.max(...offs.map(dist)) <= 4 + 1e-9, '61 columns fit within four rings');

  // Features: one per column, sized at the zoom, tallest last, estimates flagged.
  const places = [
    { id: 'aur', n: 'Aurora', lon: -104.83, lat: 39.71, pop: 45000 },
    { id: 'bre', n: 'Breckenridge', lon: -106.04, lat: 39.48, pop: 5078 },
    { id: 'tiny', n: 'Tiny', lon: -106.05, lat: 39.5, pop: 500, est: true },
  ];
  const zoom = 9, lat = 39.6, mpp = S.metresPerPixel(zoom, lat);
  const fc = S.spikeFeatures(places, zoom, lat);
  assert.equal(fc.features.length, 3 + 2, '45,000 people make three columns');
  assert.deepEqual(fc.features.map((f) => f.properties.id), ['tiny', 'aur', 'bre', 'aur', 'aur'], 'tallest drawn last');
  assert.equal(fc.features[4].properties.h, Math.round(50 * mpp), 'a full column is 50 px tall at this zoom');
  assert.equal(fc.features[0].properties.est, true);
  const ring = fc.features[2].geometry.coordinates[0];
  assert.equal(ring.length, 7, 'six sides, closed');
  assert.deepEqual(ring[0], ring[6]);
  const rx = (ring[0][0] - -106.04) * 111320 * Math.cos(39.48 * Math.PI / 180);
  assert.ok(Math.abs(rx / mpp - S.SPIKE_RADIUS_PX) < 1e-6, 'base radius is 2.5 px');
  const centres = fc.features.filter((f) => f.properties.id === 'aur').map((f) => f.geometry.coordinates[0].slice(0, 6).reduce(([a, b], [x, y]) => [a + x / 6, b + y / 6], [0, 0]));
  const kx = 111320 * Math.cos(39.71 * Math.PI / 180);
  const gaps = centres.flatMap((c, i) => centres.slice(0, i).map((d) => Math.hypot((c[0] - d[0]) * kx, (c[1] - d[1]) * 110540) / mpp));
  assert.ok(gaps.every((g) => Math.abs(g - S.SPIKE_GAP_PX) < 1e-6), 'neighbouring columns are 6 px apart');
  assert.ok(S.spikeFeatures(places, zoom + 1, lat).features[4].properties.h < fc.features[4].properties.h, 'rebuilt smaller in metres when zoomed in');
});

test('WEB-006 WEB-017 town tooltips name the population source or flag an estimate', async () => {
  const { placeLines } = await import('../apps/web/src/lib/region.ts');
  const src = { census2020: 'US Census 2020' };
  assert.equal(placeLines({ id: 'x', n: 'A', lon: 0, lat: 0, pop: 2913, el: 2766, vis: 0, popSrc: 'census2020' }, src)[0], 'Population 2,913 (US Census 2020)');
  assert.equal(placeLines({ id: 'x', n: 'A', lon: 0, lat: 0, pop: 500, el: 2766, vis: 0, est: true }, src)[0], 'Population 500 (estimated)');
  assert.equal(placeLines({ id: 'x', n: 'A', lon: 0, lat: 0, pop: 108250, el: 1655, vis: 0 }, src)[0], 'Population 108,250 (OpenStreetMap)');
  assert.equal(placeLines({ id: 'x', n: 'A', lon: 0, lat: 0, pop: 1, el: 1, vis: 2, eleEst: true }, src).length, 3);
});

test('UI-024 the proposal list gives each proposal a fixed colour, and shows ticked ones other than the open one', async () => {
  const { proposalList, overlaysFor, overlayFeatures, OVERLAY_COLORS } = await import('../apps/web/src/lib/compare.ts');
  const list = proposalList([{ group: 'Samples', prefix: 's', names: ['A', 'B'] }, { group: 'Real', prefix: 'p', names: [null, 'C'] }]);
  assert.deepEqual(list.map((e) => [e.key, e.group, e.name]), [['s0', 'Samples', 'A'], ['s1', 'Samples', 'B'], ['p1', 'Real', 'C']]);
  assert.deepEqual(list.map((e) => e.color), OVERLAY_COLORS.slice(0, 3), 'colour by place in the list, so ticking does not recolour');
  const st = [{ name: 'x', lon: -105, lat: 39.7, via: [[-104.95, 39.72]] }, { name: 'y', lon: -104.9, lat: 39.7 }];
  const get = (k) => ({ name: k, author: '', comments: [], lines: [{ name: 'L', mode: 'reg', hw: 30, hours: 18, st }, { name: 'one', mode: 'reg', hw: 30, hours: 18, st: [st[0]] }] });
  const o = overlaysFor(list, ['s0', 's1', 'p1'], 's1', get);
  assert.deepEqual(o.map((x) => x.key), ['s0', 'p1'], 'the open proposal is not drawn twice');
  assert.equal(o[0].lines.length, 1, 'a line with one station is not drawn');
  const f = overlayFeatures(o);
  const line = f.features.find((x) => x.geometry.type === 'LineString');
  assert.equal(line.geometry.coordinates.length, 3, 'follows bend points');
  assert.equal(line.properties.color, list[0].color);
  assert.equal(line.properties.name, 'A: L');
});

test('UI-025 places that would overlap are thinned when zoomed out, largest first, and all return when zoomed in', async () => {
  const D = await import('../apps/web/src/lib/declutter.ts');
  // Two towns about 3 km apart: one mark at zoom 6, both at zoom 12.
  const big = { id: 'a', lon: -105.0, lat: 39.74, pop: 700000 }, small = { id: 'b', lon: -105.035, lat: 39.74, pop: 20000 };
  const far = { id: 'c', lon: -104.8, lat: 38.83, pop: 480000 };
  assert.deepEqual(D.declutter([small, big, far], 6, D.townRadiusPx).map((p) => p.id), ['a', 'c'], 'the larger town wins, order kept');
  assert.deepEqual(D.declutter([small, big, far], 12, D.townRadiusPx).map((p) => p.id), ['b', 'a', 'c']);
  // Town circles match the style: 2.5 px up to 400 people, 10 px from 722,500.
  assert.equal(D.townRadiusPx(100), 2.5);
  assert.equal(D.townRadiusPx(1e6), 10);
  // Spike marks: a cluster's outer ring plus a column's radius (61 columns are four rings of 6 px out), or half its
  // tallest column (50 px for 20,000 people) if that is more.
  assert.equal(D.spikeRadiusPx(1000), 2.5);
  assert.equal(D.spikeRadiusPx(5000), 6.25);
  assert.equal(D.spikeRadiusPx(20000 * 7), 25);
  assert.equal(D.spikeRadiusPx(20000 * 61), 24 + 2.5);
  assert.ok(D.spikeRadiusPx(5e6) > 26.5, 'above 1,220,000 people the columns stand taller');
  // Spike clusters are wider than town circles, so fewer survive at the same zoom.
  const metro = Array.from({ length: 40 }, (_, i) => ({ id: String(i), lon: -105 + (i % 8) * 0.05, lat: 39.6 + Math.floor(i / 8) * 0.05, pop: 30000 + i * 1000 }));
  assert.ok(D.declutter(metro, 7, D.spikeRadiusPx).length < D.declutter(metro, 7, D.townRadiusPx).length);
  // World pixels: zoom 0 is one 512-pixel tile.
  assert.deepEqual(D.worldPx(0, 0, 0), [256, 256]);
});

test('UI-027 SIM-041 Follow railways draws a line along the railways, across junctions and short gaps, and declares it on the railway', async () => {
  const { followRailways, railVia, RAIL_PATH } = await import('../apps/web/src/lib/railpath.ts');
  const E = await import('../packages/engine/src/index.ts');
  // A bent main line, a branch meeting it mid-segment (a T-junction with no shared vertex), and a 5 km gap.
  const region = {
    id: 't', name: 'T', terrain: () => 0, places: [],
    railways: [
      { n: 'Main', k: 'main', p: [[0, 0], [0.2, 0.1], [0.2, 0.2]] },
      { n: 'Main north', k: 'main', p: [[0.2, 0.245], [0.2, 0.4]] }, // about 5 km after the end of Main
      { n: 'Branch', k: 'branch', p: [[0.1, 0.0505], [0.3, 0.0505]] }, // starts about 50 m from Main, between its vertices
      { n: 'Old', k: 'heritage', p: [[0, 0], [0.2, 0.4]] }, // heritage lines are never followed
    ],
  };
  const a = { name: 'A', lon: 0.005, lat: 0.003 }, b = { name: 'B', lon: 0.2, lat: 0.39 }, c = { name: 'C', lon: 0.29, lat: 0.051 };
  const via = railVia(region, a, b);
  assert.ok(via && via.length <= RAIL_PATH.maxBends, 'a path across the gap');
  assert.ok(via.some(([x, y]) => Math.abs(x - 0.2) < 1e-6 && Math.abs(y - 0.1) < 1e-6), 'it turns at the corner');
  assert.ok(railVia(region, a, c), 'and reaches the branch through the T-junction');
  assert.equal(railVia(region, a, { name: 'far', lon: 0.5, lat: 0.5 }), null, 'no railway within 2 km of a station');
  const line = { name: 'L', mode: 'reg', hw: 30, hours: 18, st: [a, b, { name: 'D', lon: 0.6, lat: 0.4 }] };
  const r = followRailways(line, region);
  assert.equal(r.line.row, 'rail');
  assert.deepEqual(r.missed, ['B to D'], 'the segment with no railway keeps its bend points and is named');
  const seg = E.seg(r.line.st[0], r.line.st[1], 'reg', region, undefined, 'auto');
  assert.ok(seg.ex > 0.8, `the followed path is on the track, share ${seg.ex}`);
  assert.equal(E.seg(a, b, 'reg', region).ex < 0.5, true, 'the straight segment mostly is not');
  assert.equal(line.row, undefined, 'the original line is not changed');
});

test('SHR-003 SIM-041 import keeps a valid right of way and drops any other', async () => {
  const E = await import('../packages/engine/src/index.ts');
  const st = [{ name: 'a', lon: 0, lat: 0 }, { name: 'b', lon: 1, lat: 0 }];
  const p = E.sanitizeProposal({ lines: ['rail', 'new', 'road', 'auto', 'tunnel', 7].map((row) => ({ mode: 'reg', st, row })) });
  assert.deepEqual(p.lines.map((l) => l.row), ['rail', 'new', 'road', undefined, undefined, undefined]);
});

test('WEB-002 the basemap comes from Protomaps\' hosted API with a key, and from the region\'s own file without one', async () => {
  const { basemapUrl, HOSTED_TILEJSON } = await import('../apps/web/src/lib/basemap.ts');
  assert.equal(basemapUrl(undefined, 'https://x.test/data/basemap.pmtiles'), 'pmtiles://https://x.test/data/basemap.pmtiles');
  assert.equal(basemapUrl('  ', 'https://x.test/data/basemap.pmtiles'), 'pmtiles://https://x.test/data/basemap.pmtiles');
  assert.equal(basemapUrl('abc123', 'https://x.test/b.pmtiles'), HOSTED_TILEJSON + '?key=abc123');
  assert.equal(HOSTED_TILEJSON, 'https://api.protomaps.com/tiles/v4.json');
});

test('WEB-018 terrain comes from Mapterhorn, or from AWS Terrain Tiles or the region\'s own file when the build asks for them', async () => {
  const { terrainTiles, MAPTERHORN_TERRAIN, AWS_TERRAIN } = await import('../apps/web/src/lib/basemap.ts');
  assert.deepEqual(terrainTiles(undefined, 'https://x.test/terrain.pmtiles'), { tiles: [MAPTERHORN_TERRAIN], maxzoom: 14, tileSize: 512 });
  assert.equal(MAPTERHORN_TERRAIN, 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp');
  assert.deepEqual(terrainTiles('aws', 'https://x.test/terrain.pmtiles'), { tiles: [AWS_TERRAIN], maxzoom: 15, tileSize: 256 });
  assert.equal(AWS_TERRAIN, 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png');
  assert.deepEqual(terrainTiles('region', 'https://x.test/terrain.pmtiles'), { url: 'pmtiles://https://x.test/terrain.pmtiles', tileSize: 256 });
});
