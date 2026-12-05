// Converts OpenStreetMap features (GeoJSON sequence from `osmium export`) into:
//   region-<id>.json       the engine's region data (SIM-019): places, railways, stations, terrain ranges
//   rail.geojsonseq        railway lines with display properties, for tippecanoe (WEB-005)
//   stations.geojsonseq    stations and stops, for tippecanoe (WEB-006)
// Rules: specs/004-osm-data-pipeline/spec.md DATA-009 to DATA-014, specs/005-web-app/spec.md WEB-006.
//
// Usage: node data/scripts/osm-to-region.mjs <features.geojsonseq> <outdir> --id colorado --name Colorado
//          --bbox -109.06,36.99,-102.04,41.00 --curated data/curated/colorado.json [--places census-places.json] [--osm-date 2026-11-27T21:00:00Z]
import { createReadStream, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';

// ---------- DATA-009 railway classification ----------

const SERVICE_TRACK = new Set(['siding', 'yard', 'spur', 'crossover']);
const URBAN = new Set(['light_rail', 'tram', 'subway', 'monorail']);

/** Returns the engine railway kind for a way's tags, or null if it is not part of the region file. */
export function classifyRailway(tags) {
  const r = tags.railway;
  const heavy = r === 'rail' || r === 'narrow_gauge';
  if (heavy && SERVICE_TRACK.has(tags.service)) return 'siding';
  if (tags.usage === 'tourism' || r === 'preserved') return 'heritage';
  if (heavy) return tags.usage === 'main' ? 'main' : 'branch';
  if (URBAN.has(r)) return 'urban';
  if (r === 'disused' || r === 'abandoned') return r;
  return null;
}

// ---------- DATA-010 population ----------

export const POPULATION_PLACEHOLDER = { city: 50000, town: 5000, village: 500 };

/** Parses an OSM population tag ("12,345", "12 345", "12345") into a whole number, or null. */
export function parsePopulation(v) {
  if (v == null) return null;
  const s = String(v).trim().replace(/[\s,  ]/g, '');
  if (!/^\d+$/.test(s)) return null;
  const n = parseInt(s, 10);
  return n > 0 ? n : null;
}

// ---------- DATA-011 elevation ----------

/** Parses an OSM ele tag into metres: "2925", "2925 m", "2925.5m", "9600 ft", "9600'". Returns null if unreadable. */
export function parseEle(v) {
  if (v == null) return null;
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*(m|ft|feet|')?\s*$/i.exec(String(v).replace(',', '.'));
  if (!m) return null;
  const n = parseFloat(m[1]);
  return m[2] && m[2].toLowerCase() !== 'm' ? n * 0.3048 : n;
}

const KY = 111.32;
const kmBetween = (a, b) => Math.hypot((a.lon - b.lon) * KY * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180), (a.lat - b.lat) * KY);

/** Fills missing elevations from the 8 nearest places that have one, weighted by inverse distance squared. */
export function fillElevations(places) {
  const known = places.filter((p) => p.el != null);
  for (const p of places) {
    if (p.el != null || !known.length) continue;
    const near = known.map((q) => [kmBetween(p, q) + 0.5, q.el]).sort((a, b) => a[0] - b[0]).slice(0, 8);
    let w = 0, s = 0;
    for (const [d, el] of near) { const k = 1 / (d * d); w += k; s += k * el; }
    p.el = Math.round(s / w);
    p.eleEst = true;
  }
  return places;
}

// ---------- DATA-014 official places ----------

/** Name used for matching official and OSM places: case, accents, punctuation and spaces ignored. */
export const normName = (n) => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Merges an official places file (DATA-013) into OSM places. Official places are matched, largest first, to the
 * nearest unmatched OSM place with the same normalised name within matchKm. Returns the merged list and counts.
 */
export function mergeOfficialPlaces(osmPlaces, official, bbox, matchKm = 20) {
  const byName = new Map();
  for (const p of osmPlaces) {
    const k = normName(p.n);
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(p);
  }
  const used = new Set(), added = [];
  let matched = 0;
  const list = [...official.places].sort((a, b) => b.pop - a.pop || a.n.localeCompare(b.n));
  for (const o of list) {
    if (!inBox([o.lon, o.lat], bbox)) continue;
    let best = null, bd = matchKm;
    const keys = new Set([o.n, ...(o.alt ?? [])].map(normName)); // DATA-014: any of the place's names
    for (const p of [...keys].flatMap((k) => byName.get(k) || [])) {
      const d = kmBetween(p, o);
      if (!used.has(p) && d <= bd) { bd = d; best = p; }
    }
    if (best) {
      used.add(best);
      best.pop = o.pop;
      delete best.est;
      best.popSrc = official.source;
      matched++;
    } else {
      added.push({ id: o.id, n: o.n, lon: o.lon, lat: o.lat, pop: o.pop, el: null, vis: 0, kind: o.kind, popSrc: official.source });
    }
  }
  return { places: [...osmPlaces, ...added], matched, added: added.length, osmOnly: osmPlaces.length - matched };
}

// ---------- CAL-009 seasonal profiles per state ----------

/** CAL-009: each place's state FIPS code, from the nearest official (Census) place, whose id is census/<state FIPS><place code>. */
export function placeStates(places, official) {
  const ref = (official?.places || []).filter((o) => /^census\/\d{7}$/.test(o.id));
  const out = new Map();
  if (!ref.length) return out;
  for (const p of places) {
    let best = null, bd = Infinity;
    for (const o of ref) { const d = kmBetween(p, o); if (d < bd) { bd = d; best = o; } }
    out.set(p, best.id.slice(7, 9));
  }
  return out;
}

/**
 * CAL-009: profiles fitted for several states. Each state's fitted profiles are stored as <id>.<state FIPS>, and a place
 * whose state has a fit for its profile id takes that one; a place whose state has none keeps the built-in profile.
 */
export function applyStateProfiles(places, fittedList, states) {
  const profiles = {}, byState = new Map();
  for (const f of fittedList) {
    if (!f.state || !Object.keys(f.profiles || {}).length) continue;
    byState.set(f.state, f);
    for (const [cls, prof] of Object.entries(f.profiles)) profiles[`${cls}.${f.state}`] = prof;
  }
  for (const p of places) {
    const st = states.get(p);
    if (p.prof && st && byState.get(st)?.profiles?.[p.prof]) p.prof = `${p.prof}.${st}`;
  }
  return profiles;
}

// ---------- DATA-012 simplification ----------

/** Douglas-Peucker simplification of [lon, lat] points with a tolerance in metres. Keeps both ends. */
export function simplify(points, toleranceM = 50) {
  if (points.length < 3) return points.slice();
  const lat0 = points[0][1] * Math.PI / 180, kx = KY * 1000 * Math.cos(lat0), ky = KY * 1000;
  const xy = points.map(([lon, lat]) => [lon * kx, lat * ky]);
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    const [ax, ay] = xy[i], [bx, by] = xy[j], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
    let best = -1, bestD = toleranceM;
    for (let k = i + 1; k < j; k++) {
      const [px, py] = xy[k];
      const d = L ? Math.abs(dy * px - dx * py + bx * ay - by * ax) / L : Math.hypot(px - ax, py - ay);
      if (d > bestD) { bestD = d; best = k; }
    }
    if (best > 0) { keep[best] = 1; stack.push([i, best], [best, j]); }
  }
  return points.filter((_, k) => keep[k]);
}

const r5 = (n) => Math.round(n * 1e5) / 1e5;

// ---------- conversion ----------

const STATION_RAILWAY = new Set(['station', 'halt', 'tram_stop']);
const RAIL_MODES = ['train', 'light_rail', 'tram', 'subway'];

/** DATA-002: true for rail stations and stops, false for aerial lifts, gondolas, buses and the like. */
export function isRailStation(t) {
  if (t.aerialway != null || t.station === 'aerialway') return false;
  if (STATION_RAILWAY.has(t.railway)) return true;
  return t.public_transport === 'station' && RAIL_MODES.some((m) => t[m] === 'yes');
}
const PLACE_KINDS = new Set(['city', 'town', 'village']);
const RAIL_PROPS = ['railway', 'usage', 'service', 'name', 'operator', 'gauge', 'electrified', 'maxspeed', 'ref', 'tunnel', 'bridge']; // tunnel, bridge: WEB-020

function pointOf(geom) {
  if (!geom) return null;
  if (geom.type === 'Point') return geom.coordinates;
  const ring = geom.type === 'Polygon' ? geom.coordinates[0] : geom.type === 'MultiPolygon' ? geom.coordinates[0][0] : null;
  if (!ring || !ring.length) return null;
  const n = ring.length;
  return [ring.reduce((s, c) => s + c[0], 0) / n, ring.reduce((s, c) => s + c[1], 0) / n];
}
const inBox = (c, b) => c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3];

/** Converts features into region data and tile features. Pure apart from its inputs. */
export function convert(features, { id, name, bbox, curated = {}, osmDate = null, official = null, fitted = null, currency = null }) {
  let places = [];
  const railways = [], stations = [], railTiles = [], stationTiles = [];
  const visitors = curated.visitors || {}, profiles = curated.profiles || {}; // CAL-003 seasonal profile per town name
  const commuters = curated.commuters || {}, parking = curated.parking || {}; // DATA-010: SIM-038 and SIM-039 inputs per town name
  const extras = (p) => {
    const c = commuters[p.n];
    if (c) { p.jobsIn = c.jobs; if (c.from) p.jobsFrom = c.from; } else { delete p.jobsIn; delete p.jobsFrom; }
    if (parking[p.n] != null) p.park = parking[p.n]; else delete p.park;
  };
  for (const f of features) {
    const t = f.properties || {}, g = f.geometry;
    const osmId = t['@id'] != null ? `${t['@type'] || 'node'}/${t['@id']}` : undefined;
    if (PLACE_KINDS.has(t.place) && t.name) {
      const c = pointOf(g);
      if (!c || !inBox(c, bbox)) continue;
      const pop = parsePopulation(t.population);
      places.push({
        id: osmId || `place/${places.length}`, n: t.name, lon: r5(c[0]), lat: r5(c[1]),
        pop: pop ?? POPULATION_PLACEHOLDER[t.place], el: parseEle(t.ele), vis: visitors[t.name] ?? 0,
        kind: t.place, ...(pop == null ? { est: true } : {}), ...(profiles[t.name] ? { prof: profiles[t.name] } : {}),
      });
    } else if (isRailStation(t)) {
      const c = pointOf(g);
      if (!c || !inBox(c, bbox)) continue;
      const s = { id: osmId, name: t.name || '', lon: r5(c[0]), lat: r5(c[1]), type: t.railway || 'station' };
      if (t.name) stations.push(s);
      stationTiles.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { name: t.name || '', railway: s.type, id: osmId } });
    } else if (t.railway && g && (g.type === 'LineString' || g.type === 'MultiLineString')) {
      const kind = classifyRailway(t);
      const props = { kind: kind || t.railway };
      for (const k of RAIL_PROPS) if (t[k] != null) props[k] = t[k];
      railTiles.push({ type: 'Feature', geometry: g, properties: props });
      if (!kind || kind === 'siding') continue;
      const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
      for (const line of lines) {
        if (!line.some((c) => inBox(c, bbox))) continue;
        const p = simplify(line, 50).map(([x, y]) => [r5(x), r5(y)]);
        if (p.length >= 2) railways.push({ n: t.name || '', k: kind, p });
      }
    }
  }
  let merge = null;
  const popSources = {};
  if (official) {
    merge = mergeOfficialPlaces(places, official, bbox); // DATA-014
    places = merge.places;
    for (const p of places) if (p.popSrc === official.source) p.vis = visitors[p.n] ?? 0;
    for (const p of places) if (p.popSrc === official.source && profiles[p.n]) p.prof = profiles[p.n]; // CAL-003
    popSources[official.source] = official.label;
  }
  for (const p of places) extras(p); // DATA-010, after DATA-014 so official places get them too
  fillElevations(places);
  places.sort((a, b) => b.pop - a.pop || a.n.localeCompare(b.n));
  const region = { id, name, bbox, osmDate, source: 'OpenStreetMap', attribution: '© OpenStreetMap contributors', license: 'ODbL-1.0', ranges: curated.ranges || [], popSources, places, railways, stations };
  if (currency) region.currency = currency; // WEB-030: from the manifest; without it the app shows US dollars
  const fittedList = (Array.isArray(fitted) ? fitted : fitted ? [fitted] : []).filter((f) => Object.keys(f.profiles || {}).length);
  if (fittedList.length === 1) { // CAL-008: fitted profiles override the built-in placeholders
    const f = fittedList[0];
    region.profiles = f.profiles;
    region.profileSource = { source: f.source, year: f.year, counters: f.counters, fit: f.fit };
  } else if (fittedList.length > 1) { // CAL-009: one set of fitted profiles per state
    region.profiles = applyStateProfiles(places, fittedList, placeStates(places.filter((p) => p.prof), official));
    region.profileSource = { source: fittedList[0].source, year: fittedList[0].year, counters: fittedList.reduce((n, f) => n + f.counters, 0), states: fittedList.map((f) => f.state) };
  }
  return { region, railTiles, stationTiles, merge };
}

// ---------- CLI ----------

async function* readSeq(path) {
  const rl = createInterface({ input: createReadStream(path, 'utf8'), crlfDelay: Infinity });
  for await (const raw of rl) {
    const line = raw.replace(/^\x1e/, '').trim();
    if (line) yield JSON.parse(line);
  }
}

async function main(argv) {
  const [input, outdir, ...rest] = argv;
  const opt = {};
  for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, '')] = rest[i + 1];
  if (!input || !outdir || !opt.id || !opt.bbox) {
    console.error('Usage: osm-to-region.mjs <features.geojsonseq> <outdir> --id <id> --name <name> --bbox w,s,e,n [--curated file] [--places official.json] [--profiles fitted.json] [--osm-date iso] [--currency json]');
    process.exit(2);
  }
  const features = [];
  for await (const f of readSeq(input)) features.push(f);
  const curated = opt.curated ? JSON.parse(readFileSync(opt.curated, 'utf8')) : {};
  const official = opt.places ? JSON.parse(readFileSync(opt.places, 'utf8')) : null;
  // CAL-009: several fitted files, one per state, are given comma separated.
  const fitted = opt.profiles ? opt.profiles.split(',').map((f) => JSON.parse(readFileSync(f, 'utf8'))) : null;
  const { region, railTiles, stationTiles, merge } = convert(features, {
    id: opt.id, name: opt.name || opt.id, bbox: opt.bbox.split(',').map(Number), curated, osmDate: opt['osm-date'] || null, official, fitted,
    currency: opt.currency ? JSON.parse(opt.currency) : null, // WEB-030
  });
  mkdirSync(outdir, { recursive: true });
  writeFileSync(join(outdir, `region-${opt.id}.json`), JSON.stringify(region));
  writeFileSync(join(outdir, 'rail.geojsonseq'), railTiles.map((f) => JSON.stringify(f)).join('\n') + '\n');
  writeFileSync(join(outdir, 'stations.geojsonseq'), stationTiles.map((f) => JSON.stringify(f)).join('\n') + '\n');
  const est = region.places.filter((p) => p.est).length, eleEst = region.places.filter((p) => p.eleEst).length;
  console.log(`${region.places.length} places (${est} with placeholder population, ${eleEst} with estimated elevation), ` +
    `${region.railways.length} railway lines, ${region.stations.length} named stations, ${railTiles.length} railway features for tiles`);
  if (region.profiles) console.log(`Seasonal profiles fitted from ${region.profileSource.counters} counters: ${Object.keys(region.profiles).join(', ')} (CAL-008, CAL-009)`);
  if (merge) console.log(`${official.label}: ${merge.matched} places matched to OSM, ${merge.added} added, ${merge.osmOnly} kept from OSM alone (DATA-014)`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv.slice(2));
