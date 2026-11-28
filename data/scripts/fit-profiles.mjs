// CAL-008: fits seasonal profiles (CAL-003) from FHWA TMAS continuous count station volumes.
//   unzip -p jan_2025_ccs_data.zip '*VOL*' | node data/scripts/fit-profiles.mjs extract --state 08 >> counts.ndjson
//   node data/scripts/fit-profiles.mjs fit counts.ndjson --year 2025 -o profiles.json
// The thresholds for sorting counters into profiles are placeholders (see specs/007 CAL-008).
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

export const DAY_TYPE_IDS = ['winterWeekend', 'winterWeekday', 'summerWeekend', 'summerWeekday', 'shoulderWeekday'];
export const DAY_COUNTS = { winterWeekend: 34, winterWeekday: 85, summerWeekend: 26, summerWeekday: 65, shoulderWeekday: 130 }; // CAL-004
export const MIN_DAYS = 8; // a counter needs this many valid days of every day type (placeholder)
export const MIN_STATIONS = 3; // a profile needs this many counters, or it keeps the built-in placeholder (placeholder)

/** CAL-008: day type of a calendar date. Winter is December to March, summer June to August, weekends Saturday and Sunday; every other day is spring and autumn. */
export function dayType(y, m, d) {
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(), we = dow === 0 || dow === 6;
  if (m === 12 || m <= 3) return we ? 'winterWeekend' : 'winterWeekday';
  if (m >= 6 && m <= 8) return we ? 'summerWeekend' : 'summerWeekday';
  return 'shoulderWeekday'; // CAL-004 counts spring and autumn weekends in this day type too
}

const num = (s) => { const t = String(s ?? '').trim(); const v = t === '' ? NaN : Number(t); return Number.isFinite(v) ? v : NaN; };

/** Column positions in a pipe-delimited TMAS volume header (2020 onward), matched by name. */
export function headerColumns(fields) {
  const low = fields.map((f) => f.trim().toLowerCase());
  const find = (re, not) => low.findIndex((f) => re.test(f) && !(not && not.test(f)));
  const cols = {
    state: find(/state/), station: find(/station/), dir: find(/dir/), lane: find(/lane/),
    year: find(/year/), month: find(/month/), day: find(/^day(_record|_of_month)?$|^day_rec/, /week/),
    hours: low.map((f, i) => [f, i]).filter(([f]) => /^(hour|hr|h)_?\d{1,2}$/.test(f))
      .sort((a, b) => +a[0].match(/\d+/)[0] - +b[0].match(/\d+/)[0]).map(([, i]) => i),
  };
  const missing = ['state', 'station', 'year', 'month', 'day'].filter((k) => cols[k] < 0);
  if (missing.length || cols.hours.length !== 24) {
    throw new Error(`Unrecognised TMAS header (missing ${[...missing, ...(cols.hours.length !== 24 ? [`24 hour columns, found ${cols.hours.length}`] : [])].join(', ')}): ${fields.join('|')}`);
  }
  return cols;
}

/**
 * Parses one volume record: pipe-delimited with a header (cols from headerColumns), or the fixed-width 2001 Traffic
 * Monitoring Guide layout (type 3, state 2-3, station 6-11, direction 12, lane 13, year 14-15, month 16-17, day 18-19,
 * then 24 hourly volumes of 5 digits from column 21). Returns null for other records or missing hours.
 */
export function parseRecord(line, cols) {
  let r;
  if (cols) {
    const f = line.split('|');
    r = { state: f[cols.state].trim(), st: f[cols.station].trim(), dir: cols.dir >= 0 ? f[cols.dir].trim() : '', lane: cols.lane >= 0 ? f[cols.lane].trim() : '',
      y: num(f[cols.year]), m: num(f[cols.month]), d: num(f[cols.day]), v: cols.hours.map((i) => num(f[i])) };
  } else {
    if (line[0] !== '3' || line.length < 140) return null;
    r = { state: line.slice(1, 3), st: line.slice(5, 11).trim(), dir: line[11], lane: line[12], y: num(line.slice(13, 15)), m: num(line.slice(15, 17)), d: num(line.slice(17, 19)),
      v: Array.from({ length: 24 }, (_, h) => num(line.slice(20 + 5 * h, 25 + 5 * h))) };
  }
  if (r.y < 100) r.y += 2000;
  if (!(r.m >= 1 && r.m <= 12 && r.d >= 1 && r.d <= 31) || r.v.some((x) => !(x >= 0))) return null;
  r.state = String(+r.state).padStart(2, '0');
  return r;
}

/** Reads TMAS volume text and yields records of one state. Header lines are detected by their lack of digits at the start. */
export async function* readVolumes(lines, state) {
  let cols = null;
  for await (const line of lines) {
    if (!line.trim()) continue;
    if (line.includes('|') && !/^\s*\d/.test(line)) { cols = headerColumns(line.split('|')); continue; }
    const r = parseRecord(line, line.includes('|') ? cols : null);
    if (r && (!state || r.state === String(+state).padStart(2, '0'))) yield r;
  }
}

/** CAL-008: each counter's factor per day type, from its daily totals over all directions and lanes. */
export function stationFactors(records, year) {
  const days = new Map(); // station -> date -> total
  for (const r of records) {
    if (year && r.y !== year) continue;
    const k = `${r.y}-${r.m}-${r.d}`;
    let s = days.get(r.st);
    if (!s) days.set(r.st, (s = new Map()));
    s.set(k, (s.get(k) || 0) + r.v.reduce((a, b) => a + b, 0));
  }
  const out = {};
  for (const [st, s] of [...days].sort((a, b) => a[0].localeCompare(b[0]))) {
    const sum = Object.fromEntries(DAY_TYPE_IDS.map((t) => [t, [0, 0]]));
    for (const [k, v] of s) {
      const [y, m, d] = k.split('-').map(Number), t = dayType(y, m, d);
      if (t && v > 0) { sum[t][0] += v; sum[t][1]++; }
    }
    if (DAY_TYPE_IDS.some((t) => sum[t][1] < MIN_DAYS)) continue;
    const mean = Object.fromEntries(DAY_TYPE_IDS.map((t) => [t, sum[t][0] / sum[t][1]]));
    const avg = DAY_TYPE_IDS.reduce((a, t) => a + DAY_COUNTS[t] * mean[t], 0) / 340;
    out[st] = Object.fromEntries(DAY_TYPE_IDS.map((t) => [t, mean[t] / avg]));
  }
  return out;
}

/** CAL-008: resort counters peak on winter weekends; commute counters are busier on weekdays; the rest are intercity. */
export function classify(f) {
  if (f.winterWeekend >= 1.2) return 'resort';
  const wd = (f.winterWeekday * 85 + f.summerWeekday * 65 + f.shoulderWeekday * 130) / 280, we = (f.winterWeekend * 34 + f.summerWeekend * 26) / 60;
  return wd >= 1.1 * we ? 'commute' : 'intercity';
}

const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const r3 = (x) => Math.round(x * 1000) / 1000;

/** CAL-008: the median factors of each class with enough counters, with the spread (interquartile range) as the residual. */
export function fitProfiles(factors) {
  const groups = {};
  for (const [st, f] of Object.entries(factors)) (groups[classify(f)] ||= []).push(st);
  const profiles = {}, fit = {};
  for (const [cls, sts] of Object.entries(groups).sort()) {
    fit[cls] = { stations: sts.length };
    if (sts.length < MIN_STATIONS) continue;
    profiles[cls] = {}; fit[cls].iqr = {};
    for (const t of DAY_TYPE_IDS) {
      const v = sts.map((s) => factors[s][t]).sort((a, b) => a - b);
      profiles[cls][t] = r3(median(v));
      fit[cls].iqr[t] = r3(v[Math.floor(0.75 * (v.length - 1))] - v[Math.floor(0.25 * (v.length - 1))]);
    }
  }
  return { profiles, fit };
}

async function main([cmd, ...argv]) {
  const opt = {}, files = [];
  for (let i = 0; i < argv.length; i++) argv[i].startsWith('-') ? (opt[argv[i].replace(/^-+/, '')] = argv[++i]) : files.push(argv[i]);
  if (cmd === 'extract') {
    let n = 0;
    for await (const r of readVolumes(createInterface({ input: process.stdin, crlfDelay: Infinity }), opt.state)) { process.stdout.write(JSON.stringify(r) + '\n'); n++; }
    console.error(`${n} records for state ${opt.state ?? 'all'}`);
    return;
  }
  if (cmd === 'fit' && opt.o) {
    const records = files.flatMap((f) => readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
    const year = opt.year ? +opt.year : undefined, factors = stationFactors(records, year);
    const { profiles, fit } = fitProfiles(factors);
    const out = { source: opt.source || 'FHWA Travel Monitoring Analysis System (TMAS) continuous count stations', year: year ?? null, state: opt.state ?? null, counters: Object.keys(factors).length, profiles, fit };
    writeFileSync(opt.o, JSON.stringify(out, null, 1) + '\n');
    console.log(`${records.length} records, ${out.counters} counters with enough days. ` +
      Object.entries(fit).map(([c, f]) => `${c}: ${f.stations} counters${profiles[c] ? ' ' + JSON.stringify(profiles[c]) : ' (too few, built-in profile kept)'}`).join('; '));
    return;
  }
  console.error('Usage: fit-profiles.mjs extract --state 08 < volumes.txt > counts.ndjson | fit counts.ndjson [--year 2025] -o profiles.json');
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv.slice(2));
