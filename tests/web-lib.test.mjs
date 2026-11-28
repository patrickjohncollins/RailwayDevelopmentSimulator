// Tests for the web app's pure modules: WEB-007 snapping, WEB-011 share links and goals, WEB-012 undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snap } from '../apps/web/src/lib/snap.ts';
import { proposalHash, proposalFromHash } from '../apps/web/src/lib/share.ts';
import { start, push, undo, redo, LIMIT } from '../apps/web/src/lib/history.ts';
import { townsConnected } from '../apps/web/src/lib/scenarios.ts';
import { sampleProposal, SAMPLE_NAMES } from '../apps/web/src/lib/samples.ts';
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
