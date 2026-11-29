// Tests for the web app's pure modules: WEB-007 snapping, WEB-011 share links, SHR-005 drafts, WEB-012 undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snap } from '../apps/web/src/lib/snap.ts';
import { proposalHash, proposalFromHash } from '../apps/web/src/lib/share.ts';
import { start, push, undo, redo, LIMIT } from '../apps/web/src/lib/history.ts';
import { DRAFT_NAMES, draftProposal } from '../apps/web/src/lib/drafts.ts';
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
  const p = { name: 'Cañon link', author: 'A', lines: [{ name: 'L', mode: 'reg', hw: 30, hours: 18, color: '', st: [{ id: undefined, name: 'a', lon: -105, lat: 39 }, { id: undefined, name: 'b', lon: -104, lat: 39 }] }], comments: [] };
  const h = proposalHash(p);
  assert.ok(h.startsWith('#p='));
  assert.deepEqual(proposalFromHash(h), p);
  assert.equal(proposalFromHash('#p=not-base64!!'), null);
  assert.equal(proposalFromHash('#about'), null);
});

test('SHR-005 SHR-001 the Colorado drafts open from the Open menu, and an old share code with a scenario still loads', () => {
  assert.deepEqual(DRAFT_NAMES, ['Summit County connected', 'Central mountains connected', 'Colorado statewide network']);
  DRAFT_NAMES.forEach((_, i) => {
    const p = draftProposal(i, E.COLORADO);
    assert.ok(p.lines.length >= 2 && p.lines.every((l) => l.st.length >= 2));
    assert.equal('scen' in p, false);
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

test('WEB-017 population spikes scale to the places in view, with the tallest at 240 px', async () => {
  const S = await import('../apps/web/src/lib/spikes.ts');
  assert.ok(Math.abs(S.metresPerPixel(0, 0) - 78271.517) < 0.01, '512-pixel tiles at zoom 0 on the equator');
  assert.ok(Math.abs(S.metresPerPixel(8, 60) - S.metresPerPixel(8, 0) / 2) < 1e-9);
  const places = [
    { id: 'den', n: 'Denver', lon: -104.99, lat: 39.74, pop: 715522 },
    { id: 'bre', n: 'Breckenridge', lon: -106.04, lat: 39.48, pop: 5078 },
    { id: 'fri', n: 'Frisco', lon: -106.1, lat: 39.57, pop: 2913 },
    { id: 'tiny', n: 'Tiny', lon: -106.05, lat: 39.5, pop: 500, est: true },
  ];
  const box = ([w, so, e, n]) => (p) => p.lon >= w && p.lon <= e && p.lat >= so && p.lat <= n;
  const state = box([-109.06, 36.99, -102.04, 41.0]), summit = box([-106.3, 39.3, -105.8, 39.7]);
  assert.equal(S.scalePlace(places, state).n, 'Denver');
  assert.equal(S.scalePlace(places, summit).n, 'Breckenridge', 'Denver is off screen');
  const whole = S.spikeHeights(places, state);
  assert.equal(whole.get('den'), 240);
  assert.ok(whole.get('bre') < 2, 'mountain towns are tiny next to Denver');
  const zoomed = S.spikeHeights(places, summit);
  assert.equal(zoomed.get('bre'), 240, 'the tallest place in view stands 240 px');
  assert.ok(Math.abs(zoomed.get('fri') - 240 * 2913 / 5078) < 1e-9, 'others are proportional to it');
  assert.equal(zoomed.has('den'), false, 'places outside the view are not drawn');
  const fp = S.flatFootprint({ lon: -106.04, lat: 39.48 }, 10, 1000, 900);
  assert.equal(fp(places[1]), true);
  assert.equal(fp(places[0]), false, 'Denver is far outside a flat zoom-10 view of Breckenridge');
  const halfW = 500 * S.metresPerPixel(10, 39.48) / (111320 * Math.cos(39.48 * Math.PI / 180));
  assert.equal(fp({ lon: -106.04 + halfW * 0.99, lat: 39.48 }), true);
  assert.equal(fp({ lon: -106.04 + halfW * 1.01, lat: 39.48 }), false, 'edge at half the width');
  assert.equal(S.spikeHeights(places, () => false), null, 'no place in view keeps the columns as they are');

  // Smooth change: from Denver's scale to Summit County's over the transition.
  const mid = S.blendHeights(whole, zoomed, 0.5);
  assert.ok(Math.abs(mid.get('bre') - (whole.get('bre') + 240) / 2) < 1e-9, 'halfway at t = 0.5');
  assert.ok(Math.abs(mid.get('den') - 120) < 1e-9, 'a place leaving the view shrinks away');
  assert.ok(S.blendHeights(whole, zoomed, 0.25).get('bre') < mid.get('bre'));
  assert.deepEqual(S.blendHeights(whole, zoomed, 1), zoomed, 'ends exactly at the new heights');
  assert.equal(S.blendHeights(whole, zoomed, 1).has('den'), false);
  assert.equal(S.blendHeights(new Map(), zoomed, 0).size, 0, 'a place entering the view grows from the ground');
  assert.equal(S.SPIKE_CHANGE_MS, 400);

  // Features: pixels converted to metres at the zoom, a closed hexagon of radius 2.5 px, estimates flagged.
  const zoom = 10, lat = 39.5, mpp = S.metresPerPixel(zoom, lat);
  const fc = S.spikeFeatures(places, zoomed, zoom, lat);
  assert.deepEqual(fc.features.map((f) => f.properties.id), ['tiny', 'fri', 'bre'], 'only places with a height, tallest last');
  const bre = fc.features[2];
  assert.equal(bre.properties.h, Math.round(240 * mpp));
  assert.equal(fc.features[0].properties.est, true);
  assert.equal(bre.properties.est, false);
  const ring = bre.geometry.coordinates[0];
  assert.equal(ring.length, 7, 'six sides, closed');
  assert.deepEqual(ring[0], ring[6]);
  const rx = (ring[0][0] - -106.04) * 111320 * Math.cos(39.48 * Math.PI / 180);
  assert.ok(Math.abs(rx / mpp - S.SPIKE_RADIUS_PX) < 1e-6, 'base radius is 2.5 px');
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
