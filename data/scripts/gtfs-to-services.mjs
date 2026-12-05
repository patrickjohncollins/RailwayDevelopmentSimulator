// Turns GTFS Schedule feeds into today's rail services for the engine, plus curated projects (spec 006).
// Usage:
//   node data/scripts/gtfs-to-services.mjs --region build/region-colorado.json --curated data/curated/colorado.json \
//     --feed rtd=build/gtfs/rtd --feed amtrak=build/gtfs/amtrak --date 2026-11-28 -o build
// Each --feed points at an unzipped feed folder. Feed URLs, terms and labels come from the curated file (SVC-001).
// Writes services-<region>.json and gtfs-match-report.md. Raw feeds are never written out (SVC-007),
// and the services file holds no OpenStreetMap names or positions (SVC-017).
import { readFileSync, writeFileSync, existsSync, createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

// ---------- CSV ----------

/** Parses CSV text (RFC 4180 quotes, optional BOM) into objects keyed by the header row. */
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  const t = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') { if (t[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const head = (rows.shift() || []).map((h) => h.trim());
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

const readTable = (dir, name) => (existsSync(join(dir, name)) ? parseCsv(readFileSync(join(dir, name), 'utf8')) : []);

export function readFeed(dir) {
  return {
    agency: readTable(dir, 'agency.txt'), routes: readTable(dir, 'routes.txt'), trips: readTable(dir, 'trips.txt'),
    stopTimes: readTable(dir, 'stop_times.txt'), stops: readTable(dir, 'stops.txt'),
    calendar: readTable(dir, 'calendar.txt'), calendarDates: readTable(dir, 'calendar_dates.txt'),
  };
}

/** Splits one CSV line into fields (RFC 4180 quotes; no line breaks inside fields). */
export function splitCsvLine(line) {
  const out = [];
  let field = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') { if (line[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { out.push(field); field = ''; }
    else field += c;
  }
  out.push(field);
  return out;
}

/**
 * SVC-023: reads a table line by line and keeps only the rows whose `field` is in `values`, so a national feed's
 * stop_times.txt never has to fit in memory whole. The field is checked before a row object is built.
 */
export async function streamTable(dir, name, field, values) {
  const file = join(dir, name);
  if (!existsSync(file)) return [];
  const lines = createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity });
  let head = null, at = -1;
  const rows = [];
  for await (let line of lines) {
    if (head === null) {
      if (line.charCodeAt(0) === 0xfeff) line = line.slice(1);
      head = splitCsvLine(line).map((h) => h.trim());
      at = head.indexOf(field);
      continue;
    }
    if (!line.trim()) continue;
    const f = splitCsvLine(line);
    if (!values.has((f[at] ?? '').trim())) continue;
    rows.push(Object.fromEntries(head.map((h, i) => [h, (f[i] ?? '').trim()])));
  }
  return rows;
}

/**
 * SVC-023: reads only what one feed needs: its small tables whole, then the trips of kept routes (SVC-002, SVC-019),
 * the representative day (SVC-003), and the stop times of the trips that run that day.
 */
export async function readFeedFor(dir, meta, from) {
  const feed = {
    agency: readTable(dir, 'agency.txt'), routes: readTable(dir, 'routes.txt'), stops: readTable(dir, 'stops.txt'),
    calendar: readTable(dir, 'calendar.txt'), calendarDates: readTable(dir, 'calendar_dates.txt'),
  };
  const kept = new Set(feed.routes.filter((r) => keepRoute(r, meta)).map((r) => r.route_id));
  feed.trips = await streamTable(dir, 'trips.txt', 'route_id', kept);
  const date = representativeDay(feed, feed.trips, from);
  const on = date ? servicesOn(feed, date) : new Set();
  const running = new Set(feed.trips.filter((t) => on.has(t.service_id)).map((t) => t.trip_id));
  feed.stopTimes = await streamTable(dir, 'stop_times.txt', 'trip_id', running);
  return { feed, date };
}

// ---------- SVC-002 Rail filter ----------

export function isRailType(t) {
  const n = +t;
  return [0, 1, 2, 12].includes(n) || (n >= 100 && n <= 117) || (n >= 400 && n <= 405) || (n >= 900 && n <= 906);
}

// ---------- SVC-024 Funiculars and cable cars ----------

/** SVC-024: funiculars (7, 1400) and passenger aerial lifts (6, 1300 to 1303); chair and drag lifts (1304 to 1306) stay out. */
export function isCableType(t) {
  const n = +t;
  return n === 6 || n === 7 || n === 1400 || (n >= 1300 && n <= 1303);
}

// ---------- SVC-019 Bus routes from listed feeds ----------

export function isBusType(t) {
  const n = +t;
  return n === 3 || (n >= 200 && n <= 209) || (n >= 700 && n <= 716);
}

/** SVC-002, SVC-019: whether a route is kept, given the feed's curated entry ({ bus, routes }). */
/** SVC-001: a listed feed is used unless its publishDerived is false, which marks an agency that objected (decision 0061). */
export function usesFeed(meta) { return !!meta && meta.publishDerived !== false; }

export function keepRoute(r, meta = {}) {
  // SVC-022: routes the curated file leaves out, by route id or short name
  if (Array.isArray(meta.skipRoutes) && meta.skipRoutes.map(String).some((x) => x === r.route_id || x === r.route_short_name)) return false;
  if (isRailType(r.route_type) || isCableType(r.route_type)) return true; // SVC-002, SVC-024
  if (meta.bus !== true || !isBusType(r.route_type)) return false;
  const list = Array.isArray(meta.routes) ? meta.routes.map(String) : null;
  return !list || list.includes(r.route_id) || list.includes(r.route_short_name);
}

// ---------- SVC-020 Bus stop spacing ----------

export const BUS_SPACING_KM = 2; // SVC-020, placeholder matching SIM-036's 2 km

/** SVC-020: indices of the stops a bus line keeps: both ends, and stops at least `km` from the last one kept. */
export function spacedStops(pos, km = BUS_SPACING_KM) {
  if (pos.length <= 2) return pos.map((_, i) => i);
  const keep = [0];
  for (let i = 1; i < pos.length - 1; i++) if (metres(pos[keep.at(-1)], pos[i]) / 1000 >= km) keep.push(i);
  const last = pos.length - 1;
  if (keep.length > 1 && metres(pos[keep.at(-1)], pos[last]) / 1000 < km) keep.pop();
  keep.push(last);
  return keep;
}

// ---------- SVC-003 Representative day ----------

const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** Service ids running on a date (YYYYMMDD), from calendar.txt and calendar_dates.txt. */
export function servicesOn(feed, date) {
  const day = DAYS[new Date(`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}T12:00:00Z`).getUTCDay()];
  const on = new Set(feed.calendar.filter((c) => c[day] === '1' && c.start_date <= date && date <= c.end_date).map((c) => c.service_id));
  for (const x of feed.calendarDates) {
    if (x.date !== date) continue;
    if (x.exception_type === '1') on.add(x.service_id);
    if (x.exception_type === '2') on.delete(x.service_id);
  }
  return on;
}

/** SVC-003: first Tuesday from `from` (YYYY-MM-DD) within 28 days with a trip, else the busiest day, earliest on a tie. */
export function representativeDay(feed, trips, from) {
  const start = new Date(from + 'T12:00:00Z');
  let best = null, bestN = 0;
  for (let i = 0; i < 28; i++) {
    const d = new Date(start.getTime() + i * 864e5), date = ymd(d), on = servicesOn(feed, date);
    const n = trips.filter((t) => on.has(t.service_id)).length;
    if (d.getUTCDay() === 2 && n > 0) return date;
    if (n > bestN) { best = date; bestN = n; }
  }
  return best;
}

// ---------- SVC-004 Station matching ----------

const R = 6371000;
export function metres(a, b) {
  const x = ((b.lon - a.lon) * Math.PI / 180) * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180), y = ((b.lat - a.lat) * Math.PI) / 180;
  return Math.hypot(x, y) * R;
}
export const normName = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w && w !== 'station' && w !== 'stop').join(' ');

export const MATCH_M = 300; // SVC-004, placeholder

/** SVC-004: match a GTFS station {name, lon, lat} to an OSM station from the region file. */
export function matchStation(g, osm) {
  const near = osm.filter((s) => s.name).map((s) => ({ s, d: metres(g, s) })).filter((x) => x.d <= MATCH_M).sort((a, b) => a.d - b.d);
  if (!near.length) return null;
  const n = normName(g.name), named = near.find((x) => normName(x.s.name) === n);
  const hit = named || near[0];
  return { osm: hit.s, d: Math.round(hit.d), method: named ? 'name' : 'nearest' };
}

// ---------- SVC-005 Line derivation ----------

const secs = (t) => { const [h, m, s] = String(t).split(':').map(Number); return h * 3600 + m * 60 + (s || 0); };
const median = (a) => { const b = [...a].sort((x, y) => x - y), k = b.length >> 1; return b.length % 2 ? b[k] : (b[k - 1] + b[k]) / 2; };
const kmLL = (a, b) => metres(a, b) / 1000;

/** SVC-005: derive the engine lines of one feed on its representative day. */
/** SVC-005: a stop pattern counts if it runs at least this share of the most frequent pattern's trips (placeholder). */
export const PATTERN_SHARE = 0.25;

export function deriveLines(feed, { feedId, bbox, osmStations, date, meta }) {
  const routes = new Map(feed.routes.filter((r) => keepRoute(r, meta)).map((r) => [r.route_id, r]));
  const railTrips = feed.trips.filter((t) => routes.has(t.route_id));
  const day = date || null, on = day ? servicesOn(feed, day) : new Set();
  const trips = railTrips.filter((t) => on.has(t.service_id));
  const tripIds = new Set(trips.map((t) => t.trip_id));
  const times = new Map();
  for (const st of feed.stopTimes) {
    if (!tripIds.has(st.trip_id)) continue;
    let a = times.get(st.trip_id); if (!a) times.set(st.trip_id, (a = []));
    a.push(st);
  }
  for (const a of times.values()) a.sort((x, y) => +x.stop_sequence - +y.stop_sequence);
  // Group stops by parent station (SVC-004).
  const stops = new Map(feed.stops.map((s) => [s.stop_id, s]));
  const groupOf = (id) => { const s = stops.get(id); return s && s.parent_station && stops.has(s.parent_station) ? s.parent_station : id; };
  const [w, s0, e, n0] = bbox, inBox = (s) => s && +s.stop_lon >= w && +s.stop_lon <= e && +s.stop_lat >= s0 && +s.stop_lat <= n0;
  const agencyName = (r) => (feed.agency.find((a) => a.agency_id === r.agency_id) || feed.agency[0] || {}).agency_name || feedId;
  const matches = new Map(), report = [];
  const station = (gid) => {
    if (matches.has(gid)) return matches.get(gid);
    const g = stops.get(gid), pos = { name: g.stop_name, lon: +g.stop_lon, lat: +g.stop_lat };
    const m = matchStation(pos, osmStations);
    const st = m ? { id: m.osm.id, name: m.osm.name, lon: m.osm.lon, lat: m.osm.lat } : { name: pos.name.slice(0, 60), lon: +pos.lon.toFixed(5), lat: +pos.lat.toFixed(5) };
    report.push({ feed: feedId, gtfs: pos.name, osm: m ? m.osm.name : null, osmId: m ? m.osm.id : null, d: m ? m.d : null, method: m ? m.method : 'unmatched' });
    matches.set(gid, st);
    return st;
  };
  const lines = [];
  for (const [rid, r] of [...routes].sort((a, b) => a[0].localeCompare(b[0]))) {
    const rTrips = trips.filter((t) => t.route_id === rid && times.has(t.trip_id));
    const dir = rTrips.some((t) => (t.direction_id || '0') === '0') ? '0' : '1';
    const dTrips = rTrips.filter((t) => (t.direction_id || '0') === dir);
    if (!dTrips.length) continue;
    // SVC-005: the longest stop sequence among those run at least a quarter as often as the most frequent one,
    // so a line keeps its outer leg when most trips turn short; then most trips, then the earliest first departure.
    const pats = new Map();
    for (const t of dTrips) {
      const seq = times.get(t.trip_id).map((x) => groupOf(x.stop_id)), k = seq.join('>');
      const dep = secs(times.get(t.trip_id)[0].departure_time || times.get(t.trip_id)[0].arrival_time);
      const p = pats.get(k);
      if (!p) pats.set(k, { seq, n: 1, first: dep }); else { p.n++; p.first = Math.min(p.first, dep); }
    }
    const top = Math.max(...[...pats.values()].map((p) => p.n));
    const pat = [...pats.values()].filter((p) => p.n >= PATTERN_SHARE * top)
      .sort((a, b) => b.seq.length - a.seq.length || b.n - a.n || a.first - b.first)[0];
    // Longest run of consecutive stations inside the bounding box.
    let best = [0, -1], cur = -1;
    pat.seq.forEach((g, i) => {
      if (inBox(stops.get(g))) { if (cur < 0) cur = i; if (i - cur > best[1] - best[0]) best = [cur, i]; } else cur = -1;
    });
    let seq = pat.seq.slice(best[0], best[1] + 1);
    const bus = !isRailType(r.route_type) && !isCableType(r.route_type); // SVC-019, SVC-024
    if (bus) { // SVC-020: thin the stops; segment times below are then measured between the kept ones
      const pos = seq.map((g) => { const x = stops.get(g); return { lon: +x.stop_lon, lat: +x.stop_lat }; });
      seq = spacedStops(pos).map((i) => seq[i]);
    }
    if (seq.length < 2) continue;
    const first = seq[0], last = seq.at(-1);
    // Trips that call at the first and last station, with their departure times by station.
    const runs = dTrips.map((t) => new Map(times.get(t.trip_id).map((x) => [groupOf(x.stop_id), secs(x.departure_time || x.arrival_time)])))
      .filter((m) => m.has(first) && m.has(last) && m.get(last) > m.get(first));
    const nTrips = runs.length;
    if (!nTrips) continue;
    const deps = runs.map((m) => m.get(first)).sort((a, b) => a - b);
    const span = (deps.at(-1) - deps[0]) / 60;
    const hw = Math.min(240, Math.max(2, nTrips >= 2 ? Math.round(span / (nTrips - 1)) || 2 : 240));
    const hours = Math.min(24, Math.max(1, Math.round((nTrips * hw) / 60)));
    const t = seq.slice(0, -1).map((g, i) => {
      const d = runs.filter((m) => m.has(g) && m.has(seq[i + 1])).map((m) => (m.get(seq[i + 1]) - m.get(g)) / 60).filter((x) => x > 0);
      return d.length ? Math.round(median(d) * 10) / 10 : 0;
    });
    const st = seq.map(station);
    const runMin = median(runs.map((m) => (m.get(last) - m.get(first)) / 60));
    const type = +r.route_type, kmh = kmLL(st[0], st.at(-1)) / (runMin / 60);
    const mode = bus ? 'bus' : isCableType(type) ? 'cable' : type === 0 || (type >= 900 && type <= 906) ? 'tram' : type === 101 || kmh > 160 ? 'hsr' : 'reg'; // SIM-040
    const color = /^[0-9a-f]{6}$/i.test(r.route_color || '') ? '#' + r.route_color.toLowerCase() : '';
    const name = (r.route_long_name && r.route_short_name ? `${r.route_short_name} ${r.route_long_name}` : r.route_short_name || r.route_long_name || rid).slice(0, 60);
    // SVC-017: a matched station is written as its OSM id alone; the app joins name and position from the region file.
    const ref = st.map((s) => (s.id ? { id: s.id } : s));
    lines.push({ name, mode, hw, hours, ...(color ? { color } : {}), st: ref, base: { hw, hours, t }, agency: agencyName(r), feed: feedId, trips: nTrips });
  }
  return { lines, report };
}

// ---------- SVC-015 Curated projects ----------

/** SVC-015: resolve project stops against region places; unknown place names are dropped.
 *  A name shared by several places (Farmington, Utah and New Mexico) takes the one nearest the line's
 *  unambiguous stops before and after it, so a line stays in one area; with none, the largest place. */
export function resolveProjects(projects, places) {
  const byName = new Map();
  for (const pl of places) { if (!byName.has(pl.n)) byName.set(pl.n, []); byName.get(pl.n).push(pl); }
  const d2 = (a, b) => { const k = Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180); return ((a.lon - b.lon) * k) ** 2 + (a.lat - b.lat) ** 2; };
  return (projects || []).map((p) => {
    const raw = (p.stops || []).map((x) => Array.isArray(x) ? [{ name: String(x[0]), lon: +x[1], lat: +x[2] }] : byName.get(x) || []);
    const anchor = raw.map((c) => (c.length === 1 ? c[0] : null));
    const st = raw.map((c, i) => {
      if (!c.length) return null;
      let q = c[0];
      if (c.length > 1) { // SVC-015: pick by the nearest anchored stops on each side
        const near = [];
        for (let j = i - 1; j >= 0; j--) if (anchor[j]) { near.push(anchor[j]); break; }
        for (let j = i + 1; j < raw.length; j++) if (anchor[j]) { near.push(anchor[j]); break; }
        if (near.length) q = c.reduce((b, x) => (near.reduce((s, a) => s + d2(x, a), 0) < near.reduce((s, a) => s + d2(b, a), 0) ? x : b));
      }
      return 'id' in q ? { id: q.id } : q; // SVC-017: the place's id only; the app joins its name and position
    }).filter(Boolean);
    const hwPlaceholder = p.hw == null;
    return {
      name: String(p.name).slice(0, 60), status: ['existing', 'construction', 'funded', 'proposed'].includes(p.status) ? p.status : 'proposed',
      mode: ['hsr', 'reg', 'tram', 'brt', 'cable'].includes(p.mode) ? p.mode : 'reg', hw: p.hw ?? 60, hours: p.hours ?? 18,
      ...(hwPlaceholder ? { placeholder: true } : {}), ...(p.opens ? { opens: String(p.opens) } : {}), ...(p.note ? { note: String(p.note) } : {}),
      source: String(p.source || ''), st,
    };
  }).filter((p) => p.st.length >= 2);
}

// ---------- SVC-007, SVC-017 Licence notices ----------

/** SVC-007, SVC-017: what the services file holds and under whose terms; written into the file itself. */
export const SERVICES_NOTICE = 'Timetables derived from each agency\'s GTFS feed, under that agency\'s own terms (see feeds[].label and feeds[].terms). '
  + 'Not under this project\'s licences. Contains no OpenStreetMap data: matched stations and project stops are given by id only, '
  + 'and their names and positions come from the region file of the same release (ODbL). Unofficial: not provided or endorsed by any agency.';

/** SVC-007, SVC-017: the match report sets OSM names beside agency names, so it says whose each column is. */
export const REPORT_NOTICE = 'The GTFS station column is derived from each agency\'s feed under its own terms. '
  + 'The OSM station column is © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright). Not under this project\'s licences.';

// ---------- Main ----------

async function main(argv) {
  const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  const feeds = argv.flatMap((a, i) => (a === '--feed' ? [argv[i + 1]] : [])).map((x) => { const [id, dir] = x.split('='); return { id, dir }; });
  const region = JSON.parse(readFileSync(opt('--region'), 'utf8'));
  const curated = JSON.parse(readFileSync(opt('--curated'), 'utf8'));
  const out = opt('-o', '.'), from = opt('--date', new Date().toISOString().slice(0, 10));
  const meta = new Map((curated.gtfs || []).map((f) => [f.id, f]));
  const result = { region: region.id, built: from, notice: SERVICES_NOTICE, feeds: [], lines: [], projects: resolveProjects(curated.projects, region.places) };
  const report = [];
  for (const { id, dir } of feeds) {
    const m = meta.get(id);
    if (!usesFeed(m)) { console.log(`Skipping ${id}: not listed, or publishDerived is false (SVC-001)`); continue; }
    const { feed, date } = await readFeedFor(dir, m, from); // SVC-023: stream the large tables
    const r = deriveLines(feed, { feedId: id, bbox: region.bbox, osmStations: region.stations || [], date, meta: m });
    result.feeds.push({ id, name: m.name, label: m.label, terms: m.terms, url: m.url, day: date, downloaded: from, lines: r.lines.length });
    result.lines.push(...r.lines);
    report.push(...r.report);
    console.log(`${id}: ${r.lines.length} lines on ${date}, ${r.report.filter((x) => x.osmId).length} of ${r.report.length} stations matched to OSM`);
  }
  const file = join(out, `services-${region.id}.json`), json = JSON.stringify(result);
  writeFileSync(file, json);
  const gz = gzipSync(json).length;
  console.log(`Wrote ${file}: ${result.lines.length} lines, ${result.projects.length} projects, ${(gz / 1024).toFixed(0)} KB gzipped`);
  if (gz > 500 * 1024) console.log('::warning::services file is over 500 KB gzipped (SVC-006)');
  const md = ['# GTFS station matches (SVC-004)', '', REPORT_NOTICE, '', '| Feed | GTFS station | OSM station | Distance, m | Method |', '| --- | --- | --- | --- | --- |',
    ...report.map((x) => `| ${x.feed} | ${x.gtfs} | ${x.osm ?? '–'} | ${x.d ?? '–'} | ${x.method} |`)];
  writeFileSync(join(out, 'gtfs-match-report.md'), md.join('\n') + '\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2)).catch((e) => { console.error(e); process.exit(1); });
