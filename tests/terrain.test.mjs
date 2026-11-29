// Tests for DATA-006 (elevation grid file) and SIM-022 (grades, tunnels and viaducts from elevation).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync, inflateSync } from 'node:zlib';
import * as E from '../packages/engine/src/index.ts';

// A grid over lon 0..1, lat 0..1, every 1/200°, with heights from f(lon, lat).
function grid(f, n = 201) {
  const data = new Int16Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) data[r * n + c] = Math.round(f(c / (n - 1), 1 - r / (n - 1)));
  return { west: 0, south: 0, east: 1, north: 1, w: n, h: n, data };
}
// Two towns 0.4° apart at the same height, with no towns or railways nearby to affect anything else.
function region(elevation) {
  const places = [
    { id: 'a', n: 'A', lon: 0.3, lat: 0.5, pop: 20000, el: 2000, vis: 0 },
    { id: 'b', n: 'B', lon: 0.7, lat: 0.5, pop: 20000, el: 2000, vis: 0 },
  ];
  return { id: 't', name: 'T', places, railways: [], terrain: () => 0.5, elevation };
}
const st = (r, id) => { const p = r.places.find((x) => x.id === id); return { id, name: p.n, lon: p.lon, lat: p.lat }; };
const ridge = (lon) => 2000 + 1400 * Math.exp(-(((lon - 0.5) / 0.03) ** 2)); // 1,400 m above the towns, about 5 km wide

// DATA-006 file layout, written the way data/scripts/build-terrain.py writes it.
function encode(g) {
  const head = Buffer.alloc(E.DEM_HEADER_BYTES);
  head.write(E.DEM_MAGIC, 0, 'ascii');
  [g.west, g.south, g.east, g.north].forEach((v, i) => head.writeDoubleLE(v, 8 + 8 * i));
  head.writeUInt32LE(g.w, 40); head.writeUInt32LE(g.h, 44);
  const pts = Buffer.alloc(g.w * g.h * 2);
  for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) {
    const i = r * g.w + c, v = c === 0 ? g.data[i] : (g.data[i] - g.data[i - 1]) << 16 >> 16;
    pts.writeInt16LE(v, i * 2);
  }
  return Buffer.concat([head, deflateSync(pts)]);
}

test('DATA-006 an elevation file round-trips through readElevationHeader and parseElevationGrid', () => {
  const g = grid((x, y) => (x < 0.5 ? -400 : 32000) + 1000 * y); // big jumps exercise the 16-bit wrap of the deltas
  const file = encode(g);
  const h = E.readElevationHeader(new Uint8Array(file));
  assert.deepEqual(h, { west: 0, south: 0, east: 1, north: 1, w: 201, h: 201 });
  const back = E.parseElevationGrid(h, new Uint8Array(inflateSync(file.subarray(E.DEM_HEADER_BYTES))));
  assert.deepEqual(back.data, g.data);
  assert.throws(() => E.readElevationHeader(new Uint8Array(64)), /Not an elevation file/);
});

test('SIM-022 ground height is bilinear between grid points and clamps at the edges', () => {
  const g = grid((x, y) => 1000 * x + 500 * y);
  assert.equal(E.elevationAt(g, 0.5, 0.5), 750);
  assert.ok(Math.abs(E.elevationAt(g, 0.1234, 0.4321) - (123.4 + 216.05)) < 1);
  assert.equal(E.elevationAt(g, -5, 0), 0);
  assert.equal(E.elevationAt(g, 9, 9), 1500);
});

test('SIM-022 a ridge between two towns needs a tunnel; flat ground needs none', () => {
  const flat = region(grid(() => 2000)), hill = region(grid((x) => ridge(x)));
  const f = E.seg(st(flat, 'a'), st(flat, 'b'), 'reg', flat), h = E.seg(st(hill, 'a'), st(hill, 'b'), 'reg', hill);
  assert.equal(f.tunnel, 0); assert.equal(f.viaduct, 0); assert.equal(f.climb, 0);
  assert.ok(h.tunnel > 2, `tunnel ${h.tunnel} km`);
  assert.ok(h.cost > f.cost + h.tunnel * E.MODES.reg.newC * 3 - 1e-9);
  assert.ok(h.runs.some((r) => r.kind === 'tunnel'));
  assert.equal(h.runs[0].from, 0); assert.equal(h.runs.at(-1).to, 1);
  assert.equal(h.profile.s.length, h.profile.ground.length);
});

test('SIM-022 a valley between two towns needs a viaduct', () => {
  const r = region(grid((x) => 2000 - 300 * Math.exp(-(((x - 0.5) / 0.01) ** 2))));
  const s = E.seg(st(r, 'a'), st(r, 'b'), 'reg', r);
  assert.ok(s.viaduct > 0.5, `viaduct ${s.viaduct} km`);
  assert.ok(s.cost > 0);
});

test('SIM-022 no track grade exceeds the mode maximum when the ends allow it', () => {
  const r = region(grid((x, y) => 1500 + 900 * Math.sin(x * 40) * Math.cos(y * 30) + 600 * x));
  for (const mode of ['hsr', 'reg', 'tram']) {
    const s = E.seg(st(r, 'a'), { name: 'b', lon: 0.62, lat: 0.58 }, mode, r);
    assert.ok(s.grade <= E.MODES[mode].grade + 1e-9, `${mode} grade ${s.grade}`);
    const t = s.profile.track;
    assert.ok(Math.abs(t[0] - E.elevationAt(r.elevation, 0.3, 0.5)) < 1e-9);
    assert.ok(Math.abs(t.at(-1) - E.elevationAt(r.elevation, 0.62, 0.58)) < 1e-9);
  }
});

test('SIM-022 grades are in metres per metre: a gentle hill within the maximum grade needs no tunnel or viaduct', () => {
  // A hill 200 m high and about 14 km wide between two towns, steepest about 2.5%: every mode can follow it.
  const r = region(grid((x) => 2000 + 200 * Math.exp(-(((x - 0.5) / 0.08) ** 2))));
  for (const mode of ['hsr', 'reg', 'tram']) {
    const s = E.seg(st(r, 'a'), st(r, 'b'), mode, r);
    assert.equal(s.tunnel, 0, `${mode} tunnel ${s.tunnel} km`);
    assert.equal(s.viaduct, 0, `${mode} viaduct ${s.viaduct} km`);
    assert.ok(s.climb > 350, `${mode} climb ${s.climb} m`); // up about 200 m and down again
    assert.ok(s.grade > 0.01 && s.grade <= E.MODES[mode].grade + 1e-9, `${mode} grade ${s.grade}`);
  }
});

test('SIM-022 ends too far apart in height give a straight track at more than the maximum grade', () => {
  const r = region(grid((x) => (x < 0.5 ? 0 : 3000)));
  const s = E.seg({ name: 'a', lon: 0.45, lat: 0.5 }, { name: 'b', lon: 0.55, lat: 0.5 }, 'reg', r);
  assert.ok(s.grade > E.MODES.reg.grade);
});

test('SIM-022 bend points are sampled along the path', () => {
  const r = region(grid((x, y) => (y < 0.3 ? 2000 : ridge(x)))); // the ridge ends south of lat 0.3, leaving flat ground at the towns' height
  const direct = E.seg(st(r, 'a'), st(r, 'b'), 'reg', r);
  const around = E.seg({ ...st(r, 'a'), via: [[0.4, 0.2], [0.6, 0.2]] }, st(r, 'b'), 'reg', r);
  assert.ok(around.tunnel < direct.tunnel, `${around.tunnel} < ${direct.tunnel}`);
  assert.ok(around.d > direct.d);
});

test('SIM-022 a region without an elevation grid is unchanged', () => {
  const r = region(undefined);
  const s = E.seg(st(r, 'a'), st(r, 'b'), 'reg', r);
  assert.equal(s.runs, undefined); assert.equal(s.viaduct, undefined);
});

// The WEB-013 proposal on a 20° by 15° region with a 1/400° elevation grid is checked in region.test.mjs.

// The web app's terrain helpers (DATA-006 loading, WEB-020 runs on the map, WEB-021 profile).
import * as T from '../apps/web/src/lib/terrain.ts';

test('DATA-006 the app decodes an elevation file with any zlib inflater', async () => {
  const g = grid((x, y) => 1000 + 500 * x - 300 * y);
  const back = await T.decodeElevationFile(new Uint8Array(encode(g)), async (b) => new Uint8Array(inflateSync(b)));
  assert.deepEqual(back.data, g.data);
});

test('WEB-020 a segment path is cut into its runs, bend points included', () => {
  const path = [{ lon: 0, lat: 0 }, { lon: 0.5, lat: 0 }, { lon: 1, lat: 0 }];
  const s = T.pathSlices(path, [{ kind: 'surface', from: 0, to: 0.25, grade: 0 }, { kind: 'tunnel', from: 0.25, to: 0.75, grade: 0 }, { kind: 'surface', from: 0.75, to: 1, grade: 0 }]);
  assert.deepEqual(s.map((x) => x.kind), ['surface', 'tunnel', 'surface']);
  assert.deepEqual(s[1].coords.map(([x]) => +x.toFixed(6)), [0.25, 0.5, 0.75]);
  assert.deepEqual(s[0].coords[0], [0, 0]); assert.deepEqual(s[2].coords.at(-1), [1, 0]);
});

test('WEB-021 a line profile joins its segments, marks stations and keeps the largest grade', () => {
  const r = region(grid((x) => ridge(x)));
  const line = { name: 'L', mode: 'reg', hw: 30, hours: 18, st: [st(r, 'a'), { name: 'Mid', lon: 0.4, lat: 0.45 }, st(r, 'b')] };
  const a = E.analyzeLine(line, r), p = T.lineProfile(line.st, a.segs, 300);
  assert.ok(p.x.length <= 302);
  assert.deepEqual(p.stations.map((s) => s.name), ['A', 'Mid', 'B']);
  assert.ok(Math.abs(p.stations[2].x - a.len) < 1e-9);
  assert.ok(p.kind.includes('tunnel'));
  assert.equal(p.maxGrade, Math.max(...a.segs.map((s) => s.grade)));
  assert.equal(T.lineProfile(line.st, E.analyzeLine(line, region(undefined)).segs), null);
});

test('WEB-026 Shift and the arrow keys rotate and tilt the 3D map, and N turns it north', async () => {
  const { viewForKey } = await import('../apps/web/src/lib/terrain.ts');
  const v = { bearing: 0, pitch: 45 };
  assert.deepEqual(viewForKey('ArrowRight', true, v), { bearing: 15, pitch: 45 });
  assert.deepEqual(viewForKey('ArrowLeft', true, v), { bearing: -15, pitch: 45 });
  assert.deepEqual(viewForKey('ArrowLeft', true, { bearing: -175, pitch: 45 }), { bearing: 170, pitch: 45 });
  assert.deepEqual(viewForKey('ArrowUp', true, { bearing: 30, pitch: 55 }), { bearing: 30, pitch: 60 });
  assert.deepEqual(viewForKey('ArrowDown', true, { bearing: 30, pitch: 5 }), { bearing: 30, pitch: 0 });
  assert.deepEqual(viewForKey('n', false, { bearing: 80, pitch: 40 }), { bearing: 0, pitch: 40 });
  assert.equal(viewForKey('ArrowLeft', false, v), null); // plain arrows still pan
  assert.equal(viewForKey('s', false, v), null); // tool keys are untouched
});
