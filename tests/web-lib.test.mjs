// Tests for the web app's pure modules: WEB-007 snapping, WEB-011 share links and goals, WEB-012 undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snap } from '../apps/web/src/lib/snap.ts';
import { proposalHash, proposalFromHash } from '../apps/web/src/lib/share.ts';
import { start, push, undo, redo, LIMIT } from '../apps/web/src/lib/history.ts';
import { townsConnected } from '../apps/web/src/lib/scenarios.ts';
import { sampleProposal, SAMPLE_NAMES } from '../apps/web/src/lib/samples.ts';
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
  const p = { name: 'Cañon link', author: 'A', scen: 'sandbox', lines: [{ name: 'L', mode: 'reg', hw: 30, hours: 18, color: '', st: [{ id: undefined, name: 'a', lon: -105, lat: 39 }, { id: undefined, name: 'b', lon: -104, lat: 39 }] }], comments: [] };
  const h = proposalHash(p);
  assert.ok(h.startsWith('#p='));
  assert.deepEqual(proposalFromHash(h), p);
  assert.equal(proposalFromHash('#p=not-base64!!'), null);
  assert.equal(proposalFromHash('#about'), null);
});

test('WEB-011 towns count as connected when one network part has stations within 3 km of each', () => {
  const R = E.COLORADO;
  const at = (n, dLat = 0) => { const p = R.places.find((x) => x.n === n); return { name: n, lon: p.lon, lat: p.lat + dLat }; };
  const line = (...st) => ({ name: 'L', mode: 'reg', hw: 30, hours: 18, st });
  assert.equal(townsConnected([line(at('Denver', 0.02), at('Boulder'))], R, 'Denver', 'Boulder'), true, '2.2 km away counts');
  assert.equal(townsConnected([line(at('Denver', 0.04), at('Boulder'))], R, 'Denver', 'Boulder'), false, '4.5 km away does not');
  assert.equal(townsConnected([line(at('Denver'), at('Golden')), line(at('Golden'), at('Boulder'))], R, 'Denver', 'Boulder'), true, 'through a shared station');
  assert.equal(townsConnected([line(at('Denver'), at('Golden')), line(at('Lakewood'), at('Boulder'))], R, 'Denver', 'Boulder'), false);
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

test('SHR-005 samples resolve by place name and run in the engine', () => {
  for (let i = 0; i < SAMPLE_NAMES.length; i++) {
    const p = sampleProposal(i, E.COLORADO);
    assert.ok(p.lines.every((l) => l.st.length >= 2), p.name);
    assert.ok(E.network(p.lines, {}, E.COLORADO).total > 0, p.name);
  }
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
  const p = { name: 'P', author: '', scen: 'sandbox', comments: [], lines: [{ name: 'L', mode: 'reg', hw: 30, hours: 18, color: '', st: [{ name: 'A', lon: -105, lat: 39.7, via: [[-105.3, 39.8]] }, { name: 'B', lon: -106, lat: 39.6 }] }] };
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

test('WEB-017 population spikes are hexagonal columns sized in screen pixels, with estimates flagged', async () => {
  const S = await import('../apps/web/src/lib/spikes.ts');
  assert.ok(Math.abs(S.metresPerPixel(0, 0) - 78271.517) < 0.01, '512-pixel tiles at zoom 0 on the equator');
  assert.ok(Math.abs(S.metresPerPixel(8, 60) - S.metresPerPixel(8, 0) / 2) < 1e-9);
  const places = [
    { id: 'a', n: 'Big', lon: -105, lat: 39.7, pop: 1000000 },
    { id: 'b', n: 'Small', lon: -105.5, lat: 39.7, pop: 500, est: true },
  ];
  const zoom = 9, lat = 39.7, mpp = S.metresPerPixel(zoom, lat);
  const fc = S.spikeFeatures(places, zoom, lat);
  assert.deepEqual(fc.features.map((f) => f.properties.id), ['b', 'a'], 'tallest drawn last');
  const big = fc.features[1], small = fc.features[0];
  assert.equal(big.properties.h, Math.round(S.SPIKE_PX_PER_MILLION * mpp), '1,000,000 people stand 240 px tall');
  assert.equal(small.properties.h, Math.round(500 * S.SPIKE_PX_PER_MILLION * mpp / 1e6), 'height is proportional to population');
  assert.equal(small.properties.est, true);
  assert.equal(big.properties.est, false);
  const ring = big.geometry.coordinates[0];
  assert.equal(ring.length, 7, 'six sides, closed');
  assert.deepEqual(ring[0], ring[6]);
  const rx = (ring[0][0] - -105) * 111320 * Math.cos(39.7 * Math.PI / 180);
  assert.ok(Math.abs(rx / mpp - S.SPIKE_RADIUS_PX) < 1e-6, 'base radius is 2.5 px');
  assert.ok(S.spikeFeatures(places, zoom + 1, lat).features[1].properties.h < big.properties.h, 'rebuilt smaller in metres when zoomed in');
});

test('WEB-006 WEB-017 town tooltips name the population source or flag an estimate', async () => {
  const { placeLines } = await import('../apps/web/src/lib/region.ts');
  const src = { census2020: 'US Census 2020' };
  assert.equal(placeLines({ id: 'x', n: 'A', lon: 0, lat: 0, pop: 2913, el: 2766, vis: 0, popSrc: 'census2020' }, src)[0], 'Population 2,913 (US Census 2020)');
  assert.equal(placeLines({ id: 'x', n: 'A', lon: 0, lat: 0, pop: 500, el: 2766, vis: 0, est: true }, src)[0], 'Population 500 (estimated)');
  assert.equal(placeLines({ id: 'x', n: 'A', lon: 0, lat: 0, pop: 108250, el: 1655, vis: 0 }, src)[0], 'Population 108,250 (OpenStreetMap)');
  assert.equal(placeLines({ id: 'x', n: 'A', lon: 0, lat: 0, pop: 1, el: 1, vis: 2, eleEst: true }, src).length, 3);
});
