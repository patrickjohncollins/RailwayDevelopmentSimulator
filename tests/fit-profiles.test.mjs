// Tests for specs/007-ridership-calibration CAL-008 (data/scripts/fit-profiles.mjs).
// Each test names the requirement IDs it verifies; tests/traceability.test.mjs checks the links.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayType, headerColumns, parseRecord, readVolumes, stationFactors, classify, fitProfiles, DAY_TYPE_IDS, DAY_COUNTS } from '../data/scripts/fit-profiles.mjs';
import { convert } from '../data/scripts/osm-to-region.mjs';
import { seasonalFactors, COLORADO } from '../packages/engine/src/index.ts';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);

// A synthetic year of daily totals for a counter whose true factors are `f`, split over two directions and 24 hours.
function synth(st, f, base = 24000, year = 2025) {
  const out = [];
  for (let t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += 864e5) {
    const dt = new Date(t), y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    const total = base * f[dayType(y, m, d)];
    for (const dir of ['1', '5']) out.push({ state: '08', st, dir, lane: '0', y, m, d, v: Array(24).fill(total / 48) });
  }
  return out;
}
const RESORT = { winterWeekend: 2, winterWeekday: 1.2, summerWeekend: 1.4, summerWeekday: 1, shoulderWeekday: 0.7 };
const COMMUTE = { winterWeekend: 0.7, winterWeekday: 1.08, summerWeekend: 0.75, summerWeekday: 1.02, shoulderWeekday: 1.06 };
const INTERCITY = { winterWeekend: 0.95, winterWeekday: 0.85, summerWeekend: 1.3, summerWeekday: 1.15, shoulderWeekday: 1 };
const norm = (f) => { const a = DAY_TYPE_IDS.reduce((s, t) => s + DAY_COUNTS[t] * f[t], 0) / 340; return Object.fromEntries(DAY_TYPE_IDS.map((t) => [t, f[t] / a])); };

test('CAL-008 day types follow the calendar: winter Dec to Mar, summer Jun to Aug, weekends Sat and Sun', () => {
  assert.equal(dayType(2025, 1, 4), 'winterWeekend'); // a Saturday
  assert.equal(dayType(2025, 1, 6), 'winterWeekday');
  assert.equal(dayType(2025, 7, 5), 'summerWeekend');
  assert.equal(dayType(2025, 7, 7), 'summerWeekday');
  assert.equal(dayType(2025, 10, 4), 'shoulderWeekday', 'spring and autumn weekends count with spring and autumn');
  assert.equal(dayType(2025, 12, 1), 'winterWeekday');
});

test('CAL-008 volume records are read from pipe-delimited files with a header and from the fixed-width 2001 TMG layout', () => {
  const hours = Array.from({ length: 24 }, (_, h) => `hour_${String(h).padStart(2, '0')}`);
  const header = ['record_type', 'state_code', 'f_system', 'station_id', 'travel_dir', 'travel_lane', 'year_record', 'month_record', 'day_record', 'day_of_week', ...hours].join('|');
  const cols = headerColumns(header.split('|'));
  const r = parseRecord(['3', '8', '1', '000123', '1', '1', '25', '1', '4', '7', ...Array(24).fill('100')].join('|'), cols);
  assert.deepEqual([r.state, r.st, r.y, r.m, r.d, r.v.length, r.v[0]], ['08', '000123', 2025, 1, 4, 24, 100]);
  const fixed = '3081100012311250104' + '7' + Array(24).fill('00100').join('') + '0';
  const q = parseRecord(fixed, null);
  assert.deepEqual([q.state, q.st, q.dir, q.y, q.m, q.d, q.v[23]], ['08', '000123', '1', 2025, 1, 4, 100]);
  assert.equal(parseRecord(['3', '8', '1', '000123', '1', '1', '25', '1', '4', '7', ...Array(23).fill('100'), ''].join('|'), cols), null, 'a missing hour drops the record');
  assert.throws(() => headerColumns(['state_code', 'station_id']), /Unrecognised TMAS header/);
});

test('CAL-008 extraction keeps one state', async () => {
  const hours = Array.from({ length: 24 }, (_, h) => `hour_${h}`);
  const lines = [['state_code', 'station_id', 'travel_dir', 'travel_lane', 'year_record', 'month_record', 'day_record', ...hours].join('|'),
    ['08', 'A', '1', '1', '2025', '3', '1', ...Array(24).fill('5')].join('|'), ['49', 'B', '1', '1', '2025', '3', '1', ...Array(24).fill('5')].join('|')];
  const got = [];
  for await (const r of readVolumes(lines, '8')) got.push(r.st);
  assert.deepEqual(got, ['A']);
});

test('CAL-008 a counter\'s factors are recovered from its daily totals, and short records are left out', () => {
  const f = stationFactors([...synth('R', RESORT), ...synth('S', RESORT).filter((r) => r.m === 1)], 2025);
  assert.deepEqual(Object.keys(f), ['R'], 'a counter with only January lacks summer days');
  for (const t of DAY_TYPE_IDS) close(f.R[t], norm(RESORT)[t], 1e-9, t);
});

test('CAL-008 counters are sorted into resort, commute and intercity, and each profile is the median of its counters', () => {
  const recs = [];
  [0.9, 1, 1.1].forEach((s, i) => {
    recs.push(...synth('r' + i, { ...RESORT, winterWeekend: RESORT.winterWeekend * s }, 10000 * (i + 1)));
    recs.push(...synth('c' + i, COMMUTE, 50000 * (i + 1)), ...synth('i' + i, INTERCITY, 8000));
  });
  recs.push(...synth('lonely', INTERCITY));
  const f = stationFactors(recs, 2025);
  assert.deepEqual(['r0', 'c0', 'i0'].map((s) => classify(f[s])), ['resort', 'commute', 'intercity']);
  const { profiles, fit } = fitProfiles(f);
  assert.deepEqual(Object.keys(profiles).sort(), ['commute', 'intercity', 'resort']);
  for (const t of DAY_TYPE_IDS) close(profiles.commute[t], norm(COMMUTE)[t], 1e-3, t);
  close(profiles.resort.winterWeekend, f.r1.winterWeekend, 1e-3, 'median counter');
  assert.equal(fit.intercity.stations, 4);
  assert.ok(fit.resort.iqr.winterWeekend > 0);
  const few = fitProfiles({ a: f.r0, b: f.r1 });
  assert.deepEqual(few.profiles, {}, 'fewer than 3 counters keep the built-in profile');
});

test('CAL-008 the data build puts fitted profiles in the region file, where they override the built-in ones', () => {
  const fitted = { source: 'test', year: 2025, counters: 9, profiles: { resort: norm(RESORT) }, fit: { resort: { stations: 3 } } };
  const { region } = convert([], { id: 't', name: 'T', bbox: [-110, 36, -101, 42], fitted });
  assert.deepEqual(region.profiles, fitted.profiles);
  assert.equal(region.profileSource.counters, 9);
  const g = seasonalFactors({ ...COLORADO.places[0], prof: 'resort' }, { ...COLORADO, profiles: region.profiles });
  DAY_TYPE_IDS.forEach((t, i) => close(g[i], norm(RESORT)[t], 1e-9, t));
  assert.equal(convert([], { id: 't', name: 'T', bbox: [-110, 36, -101, 42] }).region.profiles, undefined);
});
