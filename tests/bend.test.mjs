// Tests for SIM-021 (bend points in the engine) and the SHR-001 and SHR-003 rules that carry them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../packages/engine/src/index.ts';

// A flat made-up region on the equator: two towns 50 km apart and a railway that loops 0.1° (about 11 km) north.
const region = () => ({
  id: 'fixture', name: 'Fixture',
  places: [
    { id: 'a', n: 'Alpha', lon: 0, lat: 0, pop: 200000, el: 100, vis: 0 },
    { id: 'b', n: 'Beta', lon: 0.45, lat: 0, pop: 200000, el: 100, vis: 0 },
  ],
  railways: [{ n: 'Northern loop', k: 'main', p: [[0, 0.1], [0.45, 0.1]] }],
  terrain: () => 0,
});
const A = { id: 'a', name: 'Alpha', lon: 0, lat: 0 }, B = { id: 'b', name: 'Beta', lon: 0.45, lat: 0 };

test('SIM-021 a segment with no bend points is unchanged', () => {
  const r = region();
  assert.deepEqual(E.seg({ ...A, via: [] }, B, 'reg', r), E.seg(A, B, 'reg', r));
});

test('SIM-021 a detour through a bend point is longer, slower and dearer, with no extra station', () => {
  const r = region(), straight = E.seg(A, B, 'reg', r), bent = E.seg({ ...A, via: [[0.225, 0.2]] }, B, 'reg', r);
  assert.ok(bent.d > straight.d * 1.3, `path ${bent.d} vs ${straight.d}`);
  assert.ok(Math.abs(bent.d - 2 * E.km(A, { lon: 0.225, lat: 0.2 })) < 1e-9, 'path length is the sum of its pieces');
  assert.ok(bent.time > straight.time && bent.cost > straight.cost);
  const line = (a) => ({ name: 'L', mode: 'reg', hw: 30, hours: 18, st: [a, B] });
  assert.equal(E.analyzeLine(line({ ...A, via: [[0.225, 0.2]] }), r).stations, E.analyzeLine(line(A), r).stations);
});

test('SIM-021 bend points that follow an existing railway raise the corridor share', () => {
  const r = region(), straight = E.seg(A, B, 'reg', r);
  const onRail = E.seg({ ...A, via: [[0, 0.1], [0.45, 0.1]] }, B, 'reg', r);
  assert.equal(straight.ex, 0);
  assert.ok(onRail.ex > 0.7, `share ${onRail.ex}`); // most of the 11 km spurs at each end are off the railway
});

test('SIM-021 bend points on the last station are ignored', () => {
  const r = region(), line = (b) => ({ name: 'L', mode: 'reg', hw: 30, hours: 18, st: [A, b] });
  assert.deepEqual(E.analyzeLine(line({ ...B, via: [[1, 1]] }), r).segs, E.analyzeLine(line(B), r).segs);
});

test('SHR-001 SHR-003 SIM-021 bend points survive a share code, and bad ones are dropped', () => {
  const p = { name: 'P', author: '', scen: 'sandbox', comments: [], lines: [{ name: 'L', mode: 'reg', hw: 30, hours: 18, st: [{ ...A, via: [[0.2, 0.1], [0.3, 0.1]] }, B] }] };
  const back = E.sanitizeProposal(E.decodeProposal(E.encodeProposal(p)), region());
  assert.deepEqual(back.lines[0].st[0].via, [[0.2, 0.1], [0.3, 0.1]]);
  assert.equal(back.lines[0].st[1].via, undefined, 'no via key when there are none');
  const junk = E.sanitizeProposal({ lines: [{ mode: 'reg', st: [{ ...A, via: [[0, 0], 'x', [200, 0], [0, 95], [NaN, 1], ...Array.from({ length: 30 }, (_, i) => [i / 100, 0])] }, B] }] });
  assert.equal(junk.lines[0].st[0].via.length, 20);
  assert.deepEqual(junk.lines[0].st[0].via[0], [0, 0]);
  assert.ok(junk.lines[0].st[0].via.every(([lon, lat]) => Math.abs(lon) <= 180 && Math.abs(lat) <= 90));
});
