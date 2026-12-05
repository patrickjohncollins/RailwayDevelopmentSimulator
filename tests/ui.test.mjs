// Tests for spec 008: the map tools (UI-001), the cursor preview (UI-002) and limit warnings (UI-003).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../packages/engine/src/index.ts';
import { previewSegment, lineWarnings, toolForKey, TOOLS, MIN_SPACING_KM } from '../apps/web/src/lib/preview.ts';
import { removeStation } from '../apps/web/src/lib/bends.ts';

const R = E.COLORADO;
const at = (n) => { const p = R.places.find((x) => x.n === n); return { id: p.id, name: n, lon: p.lon, lat: p.lat }; };
const line = (mode, st) => ({ name: 'Test', mode, hw: 30, hours: 18, st });

test('UI-001 SIM-037 UI-028 every tool has a key, and keys pick tools', () => {
  assert.deepEqual(TOOLS.map((t) => t.id), ['select', 'hsr', 'reg', 'tram', 'brt', 'cable', 'station', 'bend', 'remove']);
  assert.equal(toolForKey('5'), 'cable', 'UI-028');
  assert.equal(toolForKey('4'), 'brt', 'SIM-037');
  assert.equal(toolForKey('2'), 'reg');
  assert.equal(toolForKey('v'), 'select');
  assert.equal(toolForKey('S'), 'station');
  assert.equal(toolForKey('Delete'), 'remove');
  assert.equal(toolForKey('x'), null);
});

test('UI-001 removing a middle station joins the bend points either side of it', () => {
  const a = { name: 'a', lon: 0, lat: 0, via: [[0.1, 0]] }, b = { name: 'b', lon: 0.2, lat: 0, via: [[0.3, 0]] }, c = { name: 'c', lon: 0.4, lat: 0 };
  assert.deepEqual(removeStation(line('reg', [a, b, c]), 1).st, [{ name: 'a', lon: 0, lat: 0, via: [[0.1, 0], [0.3, 0]] }, c]);
  assert.deepEqual(removeStation(line('reg', [a, b, c]), 0).st, [b, c]);
  assert.deepEqual(removeStation(line('reg', [a, b, c]), 2).st, [a, { name: 'b', lon: 0.2, lat: 0 }]);
});

test('UI-002 the preview matches what the line detail shows after the click, and changes nothing', () => {
  const L = line('reg', [at('Denver')]), before = structuredClone(L), cursor = at('Boulder');
  const p = previewSegment(L, cursor, R);
  assert.deepEqual(L, before, 'the line is not changed');
  const after = E.analyzeLine({ ...L, st: [...L.st, cursor] }, R);
  assert.equal(p.seg.cost, after.segs[0].cost);
  assert.equal(p.seg.len, after.segs[0].len);
  assert.equal(p.seg.time, after.segs[0].time);
  assert.equal(p.total, after.capex);
  assert.equal(previewSegment(line('reg', []), cursor, R), null, 'no preview before the first station');
});

test('UI-003 warnings name the value and the limit, and stay on the committed line', () => {
  const steep = previewSegment(line('reg', [at('Idaho Springs')]), at('Georgetown'), R);
  assert.equal(steep.warnings.length, 1);
  assert.match(steep.warnings[0], /^Grade \d+\.\d%, regional limit 3\.0%: needs \d+\.\d km of tunnel$/);
  const d = at('Denver'), near = { name: 'Near', lon: d.lon + 0.05, lat: d.lat };
  const close = previewSegment(line('hsr', [d]), near, R);
  assert.match(close.warnings[0], /^Stations \d+\.\d km apart, high speed minimum 15\.0 km$/);
  assert.equal(MIN_SPACING_KM.hsr, 15);
  const flat = previewSegment(line('reg', [at('Denver')]), at('Boulder'), R);
  assert.deepEqual(flat.warnings, []);
  const L = line('reg', [at('Idaho Springs'), at('Georgetown')]);
  const w = lineWarnings(L, E.analyzeLine(L, R).segs);
  assert.deepEqual(w.map((x) => [x.from, x.to]), [['Idaho Springs', 'Georgetown']]);
});

import { catchment, circle, stationCard, CATCHMENT_KM } from '../apps/web/src/lib/cards.ts';

test('UI-006 SIM-034 the catchment counts towns whose centre is inside the mode radius', () => {
  assert.deepEqual(CATCHMENT_KM, { tram: 1, brt: 1, reg: 3, hsr: 10, bus: 1, cable: 1 });
  const d = at('Denver'), place = R.places.find((p) => p.n === 'Denver');
  const c = catchment(d, 'hsr', R);
  const expect = R.places.filter((t) => E.km(d, t) <= 10);
  assert.equal(c.radius, 10);
  assert.equal(c.towns, expect.length);
  assert.equal(c.covered, expect.reduce((s, t) => s + t.pop, 0));
  assert.ok(c.covered >= place.pop);
  assert.equal(c.model, E.urbanPop(d, R), 'alone, the model population is the SIM-012 kernel (SIM-034)');
  assert.ok(catchment(d, 'tram', R).covered <= c.covered);
  const ring = circle(d, 10);
  assert.equal(ring.length, 65);
  assert.deepEqual(ring[0], ring[64]);
  assert.ok(Math.abs(E.km(d, { lon: ring[16][0], lat: ring[16][1] }) - 10) < 0.05);
});

test('UI-004 SIM-034 the station card lists the lines that call, transfers, trips and cost', () => {
  const den = at('Denver'), bou = at('Boulder'), gol = at('Golden');
  const p = { name: 'T', author: '', comments: [{ who: 'A', at: 'Denver', text: 'Hub' }], lines: [line('reg', [den, bou]), { ...line('tram', [gol, den]), name: 'Tram' }] };
  const R2 = E.network(p.lines, {}, R), c = stationCard(E.skey(den), p, R2, R);
  assert.deepEqual(c.lines.map((l) => l.li), [0, 1]);
  assert.equal(c.transfers, true);
  assert.equal(c.cost, E.MODES.reg.st + E.MODES.tram.st);
  assert.equal(c.trips, R2.pairs.filter((x) => E.skey(x.a) === E.skey(den) || E.skey(x.b) === E.skey(den)).reduce((s, x) => s + x.T, 0));
  assert.equal(c.catchment.radius, 3, 'the widest-reaching mode that calls');
  assert.equal(c.catchment.model, R2.catch.get(E.skey(den)).pop, 'the card shows the shared catchment (SIM-034)');
  assert.deepEqual(c.comments.map((m) => m.text), ['Hub']);
  assert.equal(stationCard(E.skey(bou), p, R2, R).transfers, false);
  assert.equal(stationCard('nowhere', p, R2, R), null);
});

test('UI-004 SIM-035 the card of a station joined to one of today\'s services shows its trips and catchment', () => {
  const den = at('Denver'), bou = at('Boulder'), cos = at('Colorado Springs');
  const today = { ...line('reg', [bou, den]), base: { hw: 60, hours: 18 } };
  const copy = { name: 'Union Station', lon: den.lon, lat: den.lat }; // copied coordinates, no id
  const p = { name: 'T', author: '', comments: [], lines: [line('reg', [copy, cos])] };
  const R2 = E.network([today, ...p.lines], {}, R), c = stationCard(E.skey(copy), p, R2, R);
  assert.ok(c.trips > 0);
  assert.equal(c.trips, R2.pairs.filter((x) => E.skey(x.a) === E.skey(den) || E.skey(x.b) === E.skey(den)).reduce((s, x) => s + x.T, 0));
  assert.equal(c.catchment.model, R2.catch.get(E.skey(den)).pop);
});

import { timeDistance, setStop } from '../apps/web/src/lib/service.ts';
import { freehandVia } from '../apps/web/src/lib/bends.ts';

const three = () => line('reg', [at('Denver'), at('Golden'), at('Idaho Springs')]);

test('SIM-033 a passed station saves its stop time and station cost, and makes no trips', () => {
  const L = three(), P = { ...L, st: L.st.map((s, i) => (i === 1 ? { ...s, pass: true } : s)) };
  const a = E.analyzeLine(L, R), b = E.analyzeLine(P, R), M = E.MODES.reg;
  assert.ok(Math.abs(a.segs[0].time - b.segs[0].time - (M.stop + M.dwell)) < 1e-9);
  assert.equal(a.segs[1].time, b.segs[1].time);
  assert.equal(a.stations - b.stations, M.st);
  const n = E.network([P], {}, R), golden = E.skey(at('Golden'));
  assert.ok(n.pairs.length > 0);
  assert.ok(n.pairs.every((x) => E.skey(x.a) !== golden && E.skey(x.b) !== golden));
  const ends = { ...L, st: L.st.map((s, i) => (i !== 1 ? { ...s, pass: true } : s)) };
  assert.deepEqual(E.analyzeLine(ends, R), a, 'the flag is ignored at the ends');
  assert.equal(E.sanitizeProposal({ lines: [P] }).lines[0].st[1].pass, true);
  assert.equal(E.sanitizeProposal({ lines: [{ ...L, st: L.st.map((s) => ({ ...s, pass: 'yes' })) }] }).lines[0].st[1].pass, undefined);
});

test('UI-007 the time-distance diagram runs a train each way every headway over the hour', () => {
  const L = { ...three(), hw: 15 }, segs = E.analyzeLine(L, R).segs, D = timeDistance(L, segs);
  const run = segs.reduce((s, x) => s + x.time, 0), total = segs.reduce((s, x) => s + x.len, 0);
  assert.equal(D.total, total);
  assert.deepEqual(D.stations.map((s) => s.stop), [true, true, true]);
  const down = D.traces.filter((t) => !t.up), starts = down.map((t) => t.pts[0][0]);
  assert.deepEqual(starts.filter((t) => t >= 0), [0, 15, 30, 45]);
  assert.ok(Math.min(...starts) <= -run + 15, 'trains already running at minute 0 are drawn');
  assert.ok(Math.abs(down[0].pts.at(-1)[0] - down[0].pts[0][0] - run) < 1e-9);
  assert.equal(D.traces.filter((t) => t.up).length, down.length);
  assert.deepEqual(D.traces.find((t) => t.up).pts.map((p) => p[1]).at(-1), 0);
  const P = setStop(L, 1, false);
  assert.equal(P.st[1].pass, true);
  assert.equal(timeDistance(P, E.analyzeLine(P, R).segs).stations[1].stop, false);
  assert.equal(setStop(P, 1, true).st[1].pass, undefined);
  assert.equal(setStop(L, 0, false), L, 'the ends are always stops');
});

test('UI-008 a freehand path becomes bend points at least 200 m apart', () => {
  const from = { lon: -105, lat: 39.7 }, pts = Array.from({ length: 101 }, (_, i) => ({ lon: -105 + i * 0.0005, lat: 39.7 })); // about 43 m apart
  const via = freehandVia(pts, 0.2, from);
  assert.ok(via.length >= 15 && via.length <= 20);
  const km = (a, b) => E.km({ lon: a[0], lat: a[1] }, { lon: b[0], lat: b[1] });
  for (let i = 1; i < via.length; i++) assert.ok(km(via[i - 1], via[i]) >= 0.199);
  assert.ok(km([from.lon, from.lat], via[0]) >= 0.199);
  assert.ok(km(via.at(-1), [pts.at(-1).lon, pts.at(-1).lat]) >= 0.199);
  assert.deepEqual(freehandVia([from, { lon: -104.9999, lat: 39.7 }], 0.2, from), []);
});
