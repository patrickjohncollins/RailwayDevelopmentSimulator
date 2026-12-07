// Converts the planet's railways (a GeoJSON sequence from `osmium export`, read from a file or stdin) into:
//   rail.geojsonseq      railway lines with display properties, for tippecanoe (WLD-003, WEB-005)
//   stations.geojsonseq  stations and stops, for tippecanoe (WEB-006)
//   tiles/<x>/<y>.json   the engine tiles at zoom 8 (WLD-003): railways simplified to 50 m (DATA-012) and stations
// Rules: specs/011-one-earth/spec.md WLD-002 and WLD-003; railway kinds as DATA-009.
//
// Usage: osmium export rail.osm.pbf -f geojsonseq -a type,id -o - | node data/scripts/world-rail.mjs - <outdir>
import { createReadStream, createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { classifyRailway, isRailStation, simplify } from './osm-to-region.mjs';

/** WLD-003: the zoom of the engine tiles (a placeholder). */
export const TILE_ZOOM = 8;
const MAX_LAT = 85.0511287798066;

/** WLD-003: the Web Mercator tile at `z` that holds a point, as [x, y]. */
export function tileOf(lon, lat, z = TILE_ZOOM) {
  const n = 2 ** z, la = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI / 180;
  const x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor(((1 - Math.asinh(Math.tan(la)) / Math.PI) / 2) * n);
  return [Math.min(n - 1, Math.max(0, x)), Math.min(n - 1, Math.max(0, y))];
}

/**
 * WLD-003: splits a polyline into pieces by tile. A segment goes into every tile its bounding box touches,
 * and consecutive segments in the same tile form one piece, so a segment that crosses an edge is in both tiles.
 * Returns a map from "x/y" to a list of pieces, each a list of points, in the line's order.
 */
export function splitByTile(points, z = TILE_ZOOM) {
  const out = new Map();
  const open = new Map(); // tile key -> the piece still being extended, and the index of its last segment
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1];
    const [ax, ay] = tileOf(a[0], a[1], z), [bx, by] = tileOf(b[0], b[1], z);
    for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) {
      for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) {
        const k = `${x}/${y}`, o = open.get(k);
        if (o && o.last === i - 1) { o.piece.push(b); o.last = i; continue; }
        const piece = [a, b];
        open.set(k, { piece, last: i });
        if (!out.has(k)) out.set(k, []);
        out.get(k).push(piece);
      }
    }
  }
  return out;
}

const AERIAL_PASSENGER = new Set(['cable_car', 'gondola', 'mixed_lift']);
const RAIL_PROPS = ['railway', 'aerialway', 'usage', 'service', 'name', 'operator', 'gauge', 'electrified', 'maxspeed', 'ref', 'tunnel', 'bridge'];
/** WLD-003: the zoom each kind of railway first appears at on the map (placeholders); main lines from the map's lowest zoom. */
export const MAP_MINZOOM = { main: 2, construction: 6, branch: 7, heritage: 8, disused: 8, urban: 9, cable: 9, siding: 12 };
const OTHER_MINZOOM = 11; // WLD-003: abandoned, razed, proposed, platforms and other kinds
export const mapMinzoom = (kind) => MAP_MINZOOM[kind] ?? OTHER_MINZOOM;
const r5 = (n) => Math.round(n * 1e5) / 1e5;

function pointOf(g) {
  if (!g) return null;
  if (g.type === 'Point') return g.coordinates;
  const ring = g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0][0] : null;
  if (!ring || !ring.length) return null;
  return [ring.reduce((s, c) => s + c[0], 0) / ring.length, ring.reduce((s, c) => s + c[1], 0) / ring.length];
}

/** WLD-005: an OpenStreetMap object's id unique on Earth, such as `w123` or `n456`. */
export const osmId = (t) => (t['@id'] == null ? null : `${(t['@type'] || 'node')[0]}${t['@id']}`);

/** WLD-002: the engine kind of a way: DATA-009's railway kinds, plus `cable` for passenger aerial lifts and funiculars (SIM-043). */
export function worldKind(t) {
  if (t.railway === 'funicular' || (t.aerialway && AERIAL_PASSENGER.has(t.aerialway))) return 'cable';
  return t.railway ? classifyRailway(t) : null;
}

/**
 * Collects the planet's railways into tiles and map features. Feed it features one at a time with `add`, then call `finish`.
 * Keeps the engine tiles in memory: simplified railways for the whole Earth are a few hundred MB.
 */
export function createWorld() {
  const tiles = new Map(); // "x/y" -> { railways: [], stations: [] }
  const tile = (k) => { let t = tiles.get(k); if (!t) tiles.set(k, (t = { railways: [], stations: [] })); return t; };
  const counts = { railways: 0, stations: 0, mapLines: 0, mapStations: 0 };
  return {
    tiles, counts,
    /** Returns the map features for one input feature: { rail } or { station } or null. */
    add(f) {
      const t = f.properties || {}, g = f.geometry, id = osmId(t);
      if (isRailStation(t) || (t.aerialway === 'station' && t.name)) {
        const c = pointOf(g);
        if (!c) return null;
        const s = { id, name: t.name || '', lon: r5(c[0]), lat: r5(c[1]), type: t.aerialway === 'station' ? 'aerialway' : t.railway || 'station' };
        if (t.name) { tile(tileOf(s.lon, s.lat).join('/')).stations.push(s); counts.stations++; }
        counts.mapStations++;
        return { station: { type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { name: s.name, railway: s.type, id } } };
      }
      if (!(t.railway || t.aerialway) || !g || (g.type !== 'LineString' && g.type !== 'MultiLineString')) return null;
      const kind = worldKind(t);
      if (t.aerialway && kind !== 'cable') return null; // ski lifts and the like are not passenger transport
      const props = { kind: kind || t.railway };
      for (const k of RAIL_PROPS) if (t[k] != null) props[k] = t[k];
      counts.mapLines++;
      const minzoom = mapMinzoom(props.kind);
      const rail = { type: 'Feature', geometry: g, properties: props, ...(minzoom > 2 ? { tippecanoe: { minzoom } } : {}) }; // WLD-003
      if (!kind || kind === 'siding') return { rail };
      for (const line of g.type === 'LineString' ? [g.coordinates] : g.coordinates) {
        const p = simplify(line, 50).map(([x, y]) => [r5(x), r5(y)]);
        if (p.length < 2) continue;
        counts.railways++;
        for (const [k, pieces] of splitByTile(p)) for (const piece of pieces) tile(k).railways.push({ id, n: t.name || '', k: kind, p: piece });
      }
      return { rail };
    },
    /** WLD-003, SIM-016: each tile's contents in a fixed order, so the same input always gives the same files. */
    finish() {
      const cmp = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      for (const t of tiles.values()) {
        t.railways.sort((a, b) => cmp(a, b) || a.p[0][0] - b.p[0][0] || a.p[0][1] - b.p[0][1]);
        t.stations.sort(cmp);
      }
      return [...tiles.keys()].sort();
    },
  };
}

// ---------- CLI ----------

async function main([input, outdir]) {
  if (!input || !outdir) { console.error('Usage: world-rail.mjs <features.geojsonseq | -> <outdir>'); process.exit(2); }
  mkdirSync(join(outdir, 'tiles'), { recursive: true });
  const rail = createWriteStream(join(outdir, 'rail.geojsonseq')), stations = createWriteStream(join(outdir, 'stations.geojsonseq'));
  const write = (s, line) => (s.write(line + '\n') ? null : new Promise((r) => s.once('drain', r)));
  const world = createWorld();
  const rl = createInterface({ input: input === '-' ? process.stdin : createReadStream(input, 'utf8'), crlfDelay: Infinity });
  for await (const raw of rl) {
    const line = raw.replace(/^\x1e/, '').trim();
    if (!line) continue;
    const out = world.add(JSON.parse(line));
    if (out?.rail) await write(rail, JSON.stringify(out.rail));
    if (out?.station) await write(stations, JSON.stringify(out.station));
  }
  await Promise.all([rail, stations].map((s) => new Promise((r) => s.end(r))));
  const keys = world.finish();
  for (const k of keys) {
    const [x, y] = k.split('/'), t = world.tiles.get(k);
    mkdirSync(join(outdir, 'tiles', x), { recursive: true });
    writeFileSync(join(outdir, 'tiles', x, `${y}.json`), JSON.stringify({ v: 1, z: TILE_ZOOM, x: +x, y: +y, ...t }));
  }
  const c = world.counts;
  console.log(`${c.mapLines} railway features and ${c.mapStations} stations for the map; ` +
    `${c.railways} railway lines and ${c.stations} named stations in ${keys.length} engine tiles at zoom ${TILE_ZOOM}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv.slice(2));
