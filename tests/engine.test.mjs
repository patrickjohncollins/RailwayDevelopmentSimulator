// Tests for specs/001-simulation-engine and specs/003-proposals-and-discussion.
// Each test names the requirement IDs it verifies; tests/traceability.test.mjs checks the links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../packages/engine/src/index.ts';

const R = engine.COLORADO;
// Bind the Colorado region so each test reads like the spec.
const E = {
  ...engine,
  seg: (a, b, mode) => engine.seg(a, b, mode, R),
  analyzeLine: (l) => engine.analyzeLine(l, R),
  network: (lines, opt = {}) => engine.network(lines, opt, R),
  stationPop: (s) => engine.stationPop(s, R),
};
const { MODES } = E;
const TOWN = Object.fromEntries(R.places.map((p) => [p.id, p]));
const T = (id) => ({ id, name: TOWN[id].n, lon: TOWN[id].lon, lat: TOWN[id].lat });
const line = (mode, ids, hw = MODES[mode].hw, hours = 18) => ({ name: 'L', mode, hw, hours, st: ids.map(T) });
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);

test('SIM-001 distance uses 111.32 km per degree of latitude and cos(latitude) for longitude', () => {
  close(E.km({ lon: 0, lat: 10 }, { lon: 0, lat: 11 }), 111.32, 0.01);
  close(E.km({ lon: 0, lat: 0 }, { lon: 1, lat: 0 }), 111.32, 0.01);
  close(E.km({ lon: 0, lat: 60 }, { lon: 1, lat: 60 }), 55.66, 0.01);
  close(E.km({ lon: 150, lat: -33 }, { lon: 151, lat: -33 }), 111.32 * Math.cos((33 * Math.PI) / 180), 0.01, 'southern hemisphere');
});

test('SIM-002 mode parameters match the spec table', () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(MODES).filter(([k]) => k !== 'cable').map(([k, m]) => [k, [m.vmax, m.grade, m.newC, m.upgC, m.st, m.train, m.tkm, m.stop, m.dwell, m.curv, m.hw]])),
    {
      hsr: [300, 0.035, 60, 30, 150, 40, 45, 4, 2, 1.05, 30],
      reg: [130, 0.03, 20, 6, 25, 12, 25, 2.5, 1, 1.12, 60],
      tram: [50, 0.07, 30, 30, 3, 4.5, 12, 0.6, 0.4, 1.15, 10],
      brt: [50, 0.1, 10, 10, 1.5, 1.2, 8, 0.6, 0.4, 1.15, 8],
      bus: [70, 0.1, 0, 0, 0, 0.6, 6, 0.5, 0.5, 1.2, 30],
    },
  );
});

test('SIM-003 corridor share, urban share and terrain index are fractions; trams never reuse corridors', () => {
  const s = E.seg(T('den'), T('cas'), 'reg');
  for (const v of [s.m, s.ex, s.urb]) assert.ok(v >= 0 && v <= 1);
  assert.ok(s.ex > 0.5, 'Denver to Castle Rock follows the Joint Line');
  assert.equal(E.seg(T('den'), T('cas'), 'tram').ex, 0);
  assert.ok(E.seg(T('gol'), T('ids'), 'reg').m > E.seg(T('den'), T('cas'), 'reg').m, 'mountains have a higher terrain index');
});

test('SIM-004 track length uses the curvature factor and grade is climb over length', () => {
  const s = E.seg(T('den'), T('bou'), 'reg');
  close(s.len, s.d * 1.12, 1e-9);
  close(s.grade, s.climb / (s.len * 1000), 1e-12);
  assert.ok(s.climb >= Math.abs(TOWN.den.el - TOWN.bou.el));
});

test('SIM-005 tunnels appear only where grade exceeds the mode maximum', () => {
  const plains = E.seg(T('den'), T('cas'), 'reg');
  assert.equal(plains.tunnel, 0);
  const pass = E.seg(T('gol'), T('ids'), 'reg');
  assert.ok(pass.grade > MODES.reg.grade);
  close(pass.tunnel, Math.min(pass.len * 0.9, pass.len * (1 - MODES.reg.grade / pass.grade) * 0.7), 1e-9);
});

test('SIM-006 segment cost follows the formula and corridor reuse is cheaper', () => {
  const s = E.seg(T('den'), T('cas'), 'reg'), M = MODES.reg;
  const expected = s.len * ((1 - s.ex) * M.newC + s.ex * M.upgC) * (1 + 1.4 * s.m) * (1 + 0.6 * s.urb) + s.tunnel * M.newC * 3;
  close(s.cost, expected, 1e-9);
  const asNew = s.len * M.newC * (1 + 1.4 * s.m) * (1 + 0.6 * s.urb);
  assert.ok(s.cost < asNew);
});

test('SIM-007 run time from effective speed, stop penalty and dwell', () => {
  for (const mode of ['hsr', 'reg', 'tram']) {
    const s = E.seg(T('den'), T('bou'), mode), M = MODES[mode];
    const v = mode === 'hsr' ? M.vmax * (1 - 0.5 * s.m) : mode === 'reg' ? M.vmax * (1 - 0.35 * s.m) : M.vmax;
    close(s.time, (s.len / v) * 60 + M.stop + M.dwell, 1e-9, mode);
  }
});

test('SIM-008 line operating plan: round trip, fleet, train-km, operating and capital cost', () => {
  const L = line('reg', ['foc', 'lov', 'lon', 'den'], 30, 18), a = E.analyzeLine(L), M = MODES.reg;
  close(a.rt, 2 * a.time + 12, 1e-9);
  assert.equal(a.fleet, Math.ceil((a.rt / 30) * 1.1));
  close(a.tkm, 2 * a.len * ((18 * 60) / 30) * 365, 1e-6);
  close(a.opex, (a.tkm * M.tkm) / 1e6, 1e-9);
  close(a.capex, a.civil + 4 * M.st + a.fleet * M.train, 1e-9);
  assert.equal(E.analyzeLine(line('reg', ['den'])).fleet, 0);
});

test('SIM-009 lines sharing a station form one network, and both lines count through riders', () => {
  const a = line('reg', ['bou', 'den'], 30), b = line('reg', ['den', 'cos'], 30);
  const r = E.network([a, b]);
  const through = r.pairs.find((p) => [p.a.id, p.b.id].sort().join() === 'bou,cos');
  assert.ok(through, 'Boulder to Colorado Springs is reachable with a transfer');
  const solo = E.network([b]);
  assert.ok(r.lineRiders[1] > solo.lineRiders[0], 'the feeder adds riders to the second line');
});

test('SIM-035 a station copied from another line without its id joins that station, and scores as if it held the id', () => {
  const existing = { ...line('reg', ['bou', 'den'], 30), base: { hw: 30, hours: 18 } }; // like today's services: stations with ids
  const copied = { name: 'L', mode: 'reg', hw: 30, hours: 18, st: [{ name: 'Union Station', lon: TOWN.den.lon, lat: TOWN.den.lat }, T('cos')] };
  const withId = line('reg', ['den', 'cos'], 30);
  const before = JSON.stringify(copied);
  const j = E.network([existing, copied]), w = E.network([existing, withId]);
  assert.equal(JSON.stringify(copied), before, 'scoring leaves the proposal unchanged');
  assert.ok(j.pairs.some((p) => [p.a.id, p.b.id].sort().join() === 'bou,cos'), 'riders change at the joined station');
  close(j.total, w.total, 1e-9, 'same riders as with the id');
  assert.equal(j.joins.get(E.skey(copied.st[0])), E.skey(T('den')));
  // About 30 m east is too far to join
  const far = { ...copied, st: [{ ...copied.st[0], lon: TOWN.den.lon + 0.00035 }, T('cos')] };
  const f = E.network([existing, far]);
  assert.equal(f.joins.size, 0);
  assert.ok(f.catch.has(E.skey(far.st[0])), 'it stays a station of its own');
});

test('SIM-036 riders can board at a nearby station that is not on their line, so adding a station never loses riders', () => {
  // A tram beside Boulder's regional station shares Boulder's people; without access links those people could not reach Denver
  const reg = line('reg', ['bou', 'den'], 30);
  const near = (dLon, name) => ({ name, lon: TOWN.bou.lon + dLon, lat: TOWN.bou.lat + 0.004 });
  const tram = { name: 'Tram', mode: 'tram', hw: 10, hours: 18, st: [near(-0.01, 'West'), near(0.01, 'East')] };
  const alone = E.network([reg]), both = E.network([reg, tram]);
  assert.ok(both.total >= alone.total, `${both.total} >= ${alone.total}`);
  assert.ok(both.pairs.some((p) => p.a.name === 'West' || p.b.name === 'West'), 'riders drawn to a tram stop still travel to Denver');
  // With catchments 'each' (the original prototype) there are no access links
  const each = E.network([reg, tram], { catchments: 'each' });
  assert.ok(!each.pairs.some((p) => p.a.name === 'West' || p.b.name === 'West'));
});

test('SIM-010 ski traffic slows car trips into the mountains but not on the plains', () => {
  const mtn = [line('reg', ['den', 'bre'])], flat = [line('reg', ['den', 'cos'])];
  const car = (lines, ski) => E.network(lines, { ski }).pairs[0].tCar;
  close(car(mtn, true) / car(mtn, false), 1.35, 1e-9);
  close(car(flat, true), car(flat, false), 1e-9);
});

test('SIM-011 ridership: Denver to Boulder in range, and faster service never lowers it', () => {
  const r30 = E.network([line('reg', ['den', 'bou'], 30)]);
  assert.ok(r30.total >= 3000 && r30.total <= 15000, `got ${r30.total}`);
  const r15 = E.network([line('reg', ['den', 'bou'], 15)]);
  assert.ok(r15.total >= r30.total);
  const hsr = E.network([line('hsr', ['den', 'bou'], 30)]);
  assert.ok(hsr.pairs[0].tRail < r30.pairs[0].tRail);
  const near = [{ name: 'a', lon: -104.99, lat: 39.74 }, { name: 'b', lon: -104.94, lat: 39.74 }];
  assert.equal(E.network([{ name: 'short', mode: 'reg', hw: 30, hours: 18, st: near }]).pairs.length, 0, 'pairs under 6 km are not counted');
});

// SIM-034 helpers: an OSM-style station at a town's point, and n stations evenly spaced from a to b.
const O = (id) => ({ ...T(id), id: 'osm:' + id });
const along = (a, b, n) => Array.from({ length: n }, (_, i) => ({ name: 's' + i, lon: a.lon + ((b.lon - a.lon) * i) / (n - 1), lat: a.lat + ((b.lat - a.lat) * i) / (n - 1) }));
const riders = (mode, st, hw, opt) => E.network([{ name: 'L', mode, hw, hours: 18, st }], opt).total;

test('SIM-011 SIM-034 Denver to Boulder is in range with OSM station ids too', () => {
  const r = riders('reg', [O('den'), O('bou')], 30);
  assert.ok(r >= 3000 && r <= 15000, `got ${r}`);
});

test('SIM-034 two stations at one point split their places evenly and add up to one station', () => {
  const at = (k, s) => new Map(s.map((x, i) => [k + i, x]));
  const one = engine.catchments(at('a', [T('den')]), R).get('a0');
  const two = engine.catchments(at('b', [T('den'), { ...T('den'), id: undefined }]), R);
  close(two.get('b0').mass, one.mass / 2, 1e-9 * one.mass);
  close(two.get('b1').mass, one.mass / 2, 1e-9 * one.mass);
  close(two.get('b0').pop + two.get('b1').pop, one.pop, 1e-9 * one.pop);
  close(one.pop, engine.urbanPop(T('den'), R), 1e-9 * one.pop, 'a lone station draws the SIM-012 kernel, uncapped');
});

test('SIM-034 CAL-004 a town id and an OSM station at the same point give identical results', () => {
  for (const opt of [{}, { seasons: true }]) {
    const ids = ['den', 'gol', 'ids', 'sil', 'fri', 'bre'];
    const a = E.network([{ name: 'L', mode: 'reg', hw: 60, hours: 18, st: ids.map(T) }], opt);
    const b = E.network([{ name: 'L', mode: 'reg', hw: 60, hours: 18, st: ids.map(O) }], opt);
    assert.equal(b.total, a.total);
    assert.deepEqual(b.days.map((d) => d.riders), a.days.map((d) => d.riders));
  }
  const f = E.network([{ name: 'L', mode: 'reg', hw: 60, hours: 18, st: ['den', 'bre'].map(O) }], { seasons: true }).catch.get('osm:bre').f;
  assert.ok(f[0] > 1.5 * f[4], 'an OSM station at Breckenridge takes the resort profile');
});

test('SIM-034 more stops on the same track do not multiply riders', () => {
  const den = T('den'), bou = T('bou');
  const two = riders('reg', [den, bou], 30), twelve = riders('reg', [den, ...along(den, bou, 12).slice(1, -1), bou], 30);
  assert.ok(twelve < 2 * two, `${twelve} with 12 stations vs ${two} with 2`);
  const a = { lon: den.lon - 0.11, lat: den.lat }, b = { lon: den.lon + 0.11, lat: den.lat };
  const t20 = riders('tram', along(a, b, 20), 10), t40 = riders('tram', along(a, b, 40), 10);
  assert.ok(t40 < 1.5 * t20, `${t40} with 40 tram stops vs ${t20} with 20`);
  const each = riders('reg', [den, ...along(den, bou, 12).slice(1, -1), bou], 30, { catchments: 'each' });
  assert.ok(each > 5 * two, 'the original rule is still available and still multiplies');
});

test('SIM-012 station population includes visitors; free stops are capped at 60,000', () => {
  assert.equal(E.stationPop(T('bre')), TOWN.bre.pop * (1 + TOWN.bre.vis));
  assert.equal(E.stationPop({ name: 'stop', lon: TOWN.den.lon + 0.01, lat: TOWN.den.lat }), 60000);
});

test('SIM-013 tram local riders scale with frequency', () => {
  const stops = [[-105.05, 39.74], [-105.0, 39.74], [-104.95, 39.74]].map(([lon, lat], i) => ({ name: 's' + i, lon, lat }));
  const tram = (hw) => E.network([{ name: 't', mode: 'tram', hw, hours: 18, st: stops }]).total;
  close(tram(5) / tram(20), Math.sqrt(10 / 5) / Math.sqrt(10 / 20), 1e-9);
});

test('SIM-037 SIM-002 bus rapid transit is an urban mode: cheaper than tram, fewer local riders, no rail corridors', () => {
  const stops = [[-105.05, 39.74], [-105.0, 39.74], [-104.95, 39.74]].map(([lon, lat], i) => ({ name: 's' + i, lon, lat }));
  const on = (mode) => ({ name: 'L', mode, hw: 8, hours: 18, st: stops });
  const tram = E.network([on('tram')]), brt = E.network([on('brt')]);
  assert.ok(brt.capex < tram.capex / 2, 'BRT costs well under half a tram on the same stops');
  close(brt.total / tram.total, 0.8, 1e-9, 'local riders are 0.8 of a tram\'s');
  assert.equal(E.seg(T('den'), T('cas'), 'brt').ex, 0, 'BRT never reuses a rail corridor');
  close(E.seg(T('den'), T('aur'), 'brt').v, MODES.brt.vmax, 1e-9, 'speed is the top speed, as for tram');
  assert.equal(E.isUrban('brt'), true);
  assert.equal(E.isUrban('reg'), false);
});

test('SIM-037 SIM-007 bus rapid transit runs at highway speed between towns and at top speed in cities', () => {
  const rural = E.seg(T('gws'), T('asp'), 'brt'), city = E.seg(T('den'), T('aur'), 'brt');
  assert.ok(rural.urb < 0.5, 'Glenwood Springs to Aspen is mostly outside cities');
  close(rural.v, 1 / (rural.urb / MODES.brt.vmax + (1 - rural.urb) / MODES.brt.vroad), 1e-9);
  assert.ok(rural.v > city.v && rural.v <= 80, 'faster than in the city, never over 80 km/h');
  close(E.seg(T('gws'), T('asp'), 'tram').v, MODES.tram.vmax, 1e-9, 'tram keeps its top speed');
});

// SIM-038, SIM-039: a copy of the Colorado region with resort inputs on some places.
const withPlaces = (set) => ({ ...R, places: R.places.map((p) => (set[p.id] ? { ...p, ...set[p.id] } : p)) });
const brtLine = (ids) => ({ name: 'B', mode: 'brt', hw: 15, hours: 18, st: ids.map(T) });

test('SIM-038 workers coming in add commuter trips between their homes and their work, and nothing elsewhere', () => {
  const R2 = withPlaces({ asp: { jobsIn: 5000, jobsFrom: ['Glenwood Springs'] } });
  const flows = engine.commuterFlows(R2);
  assert.equal(flows.length, 1);
  close(flows[0].trips, engine.COMMUTE.day * 5000, 1e-9, 'all of them live in the one home place');
  const rf = [brtLine(['gws', 'asp'])], other = [line('reg', ['den', 'bou'], 30)];
  assert.ok(engine.network(rf, {}, R2).total > engine.network(rf, {}, R).total + 500, 'an Aspen to Glenwood Springs line gains commuters');
  assert.equal(engine.network(other, {}, R2).total, engine.network(other, {}, R).total, 'a line elsewhere is unchanged');
  assert.ok(engine.network(rf, { seasons: true }, R2).total > engine.network(rf, { seasons: true }, R).total, 'with day types too');
  assert.ok(engine.network(rf, { catchments: 'each' }, R2).total > engine.network(rf, { catchments: 'each' }, R).total, 'and with catchments set to each');
  assert.deepEqual(engine.commuterFlows(withPlaces({})), [], 'no jobsIn, no flows');
  const near = engine.commuterFlows(withPlaces({ asp: { jobsIn: 1000 } }));
  assert.ok(near.length > 0 && near.every((f) => { const d = engine.km(R.places[f.job], R.places[f.home]); return d >= 6 && d <= engine.COMMUTE.km; }), 'without names, homes are 6 to 80 km away');
});

test('SIM-039 SIM-010 parking minutes at a station are added to car time for pairs that touch it', () => {
  const R2 = withPlaces({ asp: { park: 15 } });
  const lines = [brtLine(['eag', 'gws', 'asp']), line('reg', ['den', 'bou'], 30)];
  const a = engine.network(lines, {}, R), b = engine.network(lines, {}, R2);
  const key = (p) => p.a.name + '|' + p.b.name, before = new Map(a.pairs.map((p) => [key(p), p]));
  let touched = 0;
  for (const p of b.pairs) {
    const q = before.get(key(p));
    if (!q) continue;
    if (p.a.name === 'Aspen' || p.b.name === 'Aspen') { touched++; close(p.tCar - q.tCar, 15, 0.5, key(p)); assert.ok(p.share > q.share, key(p)); }
    else { assert.equal(p.tCar, q.tCar, key(p)); assert.equal(p.T, q.T, key(p)); }
  }
  assert.ok(touched > 0);
});

test('SIM-014 high speed fares are 50% higher than regional for the same trip', () => {
  const reg = E.network([line('reg', ['den', 'cos'])]), hsr = E.network([line('hsr', ['den', 'cos'])]);
  const perRider = (r) => r.revY / (r.total * 340) * 1e6;
  close(perRider(hsr) / perRider(reg), 1.5, 1e-9);
});

test('SIM-015 scorecard figures and grade bands', () => {
  const r = E.network([line('reg', ['den', 'bou'], 30)]);
  close(r.recovery, r.revY / r.opex, 1e-12);
  close(r.perTrip, (r.capex + 30 * (r.opex - r.revY)) / (r.total * 340 * 30) * 1e6, 1e-9);
  assert.ok(r.co2 > 0);
  assert.deepEqual([7.99, 8, 14.99, 29.99, 59.99, 60].map(E.grade), ['A', 'B', 'B', 'C', 'D', 'F']);
});

test('SIM-016 results are deterministic', () => {
  const lines = [line('hsr', ['foc', 'den', 'cos', 'pue']), line('reg', ['den', 'gol', 'ids', 'sil', 'bre'])];
  assert.deepEqual(E.network(lines, { ski: true }), E.network(structuredClone(lines), { ski: true }));
});

test('SHR-001 SHR-002 share codes round-trip a proposal, including non-ASCII names', () => {
  const p = { name: 'Cañon City link', author: 'A', lines: [line('reg', ['pue', 'can'])], comments: [{ who: 'B', at: 'General', text: 'Olé' }] };
  assert.deepEqual(E.decodeProposal(E.encodeProposal(p)), p);
});

test('SHR-001 SHR-003 import rejects junk, drops bad parts and clamps values', () => {
  assert.throws(() => E.sanitizeProposal({ name: 'x' }));
  assert.throws(() => E.sanitizeProposal(null));
  const p = E.sanitizeProposal({
    name: 'n'.repeat(500), scen: '<script>',
    lines: [
      { name: 'ok', mode: 'reg', hw: 1, hours: 99, color: 'red', st: [{ name: 'a', lon: -105, lat: 39 }, { name: 'bad', lon: 'x', lat: 39 }, { name: 'far', lon: 500, lat: 0 }] },
      { name: 'bad mode', mode: 'rocket', st: [] },
    ],
    comments: Array.from({ length: 300 }, () => ({ who: 'w', text: 't'.repeat(5000) })),
  });
  assert.equal(p.name.length, 80);
  assert.equal('scen' in p, false, 'a scenario from an older proposal is dropped (decision 0041)');
  assert.equal(p.lines.length, 1);
  assert.deepEqual([p.lines[0].hw, p.lines[0].hours, p.lines[0].color, p.lines[0].st.length], [2, 24, '', 1]);
  assert.equal(p.comments.length, 200);
  assert.equal(p.comments[0].text.length, 1000);
});
