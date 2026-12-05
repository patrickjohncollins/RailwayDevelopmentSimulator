// DATA-017: reads a region manifest (data/regions/<id>.json) and turns its areas' Geofabrik outlines into one outline.
// Usage:
//   node data/scripts/region-manifest.mjs env <manifest>                       prints the build settings as NAME=value lines
//   node data/scripts/region-manifest.mjs outline <out.geojson> <a.poly> ...   writes the outline and prints BBOX=, AREA_KM2=
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HTTPS = /^https:\/\/[^\s"'`$;|&<>]+$/;

/** DATA-017: checks a manifest and returns its problems, so a bad one stops the build before any download. */
export function checkManifest(m) {
  const problems = [];
  if (!m || typeof m !== 'object') return ['the manifest is not an object'];
  if (typeof m.id !== 'string' || !ID.test(m.id)) problems.push('id must be lowercase letters, digits and hyphens');
  if (typeof m.name !== 'string' || !m.name.trim()) problems.push('name is missing');
  if (m.tmasYear !== undefined && !/^\d{4}$/.test(m.tmasYear)) problems.push('tmasYear must be a four-digit year');
  if (m.currency !== undefined) { // WEB-030
    const c = m.currency;
    if (!c || !/^[A-Z]{3}$/.test(c.code ?? '')) problems.push('currency.code must be a three-letter ISO 4217 code');
    if (!(typeof c?.perUsd === 'number' && Number.isFinite(c.perUsd) && c.perUsd > 0)) problems.push('currency.perUsd must be a positive number');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c?.date ?? '')) problems.push('currency.date must be a date like 2026-12-04');
    if (!HTTPS.test(c?.source ?? '')) problems.push('currency.source must be an https URL');
  }
  if (!Array.isArray(m.areas) || m.areas.length === 0) return [...problems, 'areas must list at least one area'];
  m.areas.forEach((a, i) => {
    const at = `areas[${i}]`;
    if (typeof a.name !== 'string' || !a.name.trim()) problems.push(`${at}.name is missing`);
    if (!HTTPS.test(a.extract ?? '') || !a.extract.endsWith('.osm.pbf')) problems.push(`${at}.extract must be an https URL of an .osm.pbf file`);
    if (!HTTPS.test(a.outline ?? '') || !a.outline.endsWith('.poly')) problems.push(`${at}.outline must be an https URL of a .poly file`);
    if (a.census !== undefined && !/^[A-Za-z_]+:[a-z]{2}$/.test(a.census)) problems.push(`${at}.census must look like Colorado:co`);
    if (a.places !== undefined && a.places !== 'ch-bfs') problems.push(`${at}.places must be ch-bfs, the only official places source besides the Census`); // DATA-013
    if (a.curated !== undefined && !(typeof a.curated === 'string' && ID.test(a.curated))) problems.push(`${at}.curated must name a file in data/curated without .json`);
    if (a.tmas !== undefined && !(/^\d{2}$/.test(a.tmas.fips ?? '') && /^[A-Z]{2}$/.test(a.tmas.code ?? ''))) problems.push(`${at}.tmas needs a two-digit fips and a two-letter code`);
  });
  return problems;
}

/** DATA-017: the workflow's settings from a manifest. Seasonal profiles are fitted for every area with TMAS counters (CAL-009). */
export function buildEnv(m) {
  const tmas = m.tmasYear ? m.areas.filter((a) => a.tmas).map((a) => a.tmas) : [];
  return {
    REGION: m.id,
    REGION_NAME: m.name,
    EXTRACT_URLS: m.areas.map((a) => a.extract).join(' '),
    OUTLINE_URLS: m.areas.map((a) => a.outline).join(' '),
    CURATED_FILES: m.areas.filter((a) => a.curated).map((a) => `data/curated/${a.curated}.json`).join(' '),
    CENSUS_STATES: m.areas.filter((a) => a.census).map((a) => a.census).join(','),
    TMAS_STATES: tmas.map((t) => `${t.fips}:${t.code}`).join(' '),
    TMAS_YEAR: tmas.length ? m.tmasYear : '',
    CURRENCY: m.currency ? JSON.stringify(m.currency) : '', // WEB-030
    SWISS_PLACES: m.areas.some((a) => a.places === 'ch-bfs') ? '1' : '', // DATA-013, decision 0066
  };
}

/** Parses an Osmosis polygon file (.poly, as Geofabrik publishes) into GeoJSON polygon rings: [{ outer, holes }]. */
export function parsePoly(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const polygons = [];
  let ring = null, hole = false;
  for (let i = 1; i < lines.length; i++) { // the first line is the file's name
    const l = lines[i];
    if (!l) continue;
    if (ring === null) {
      if (l === 'END') break; // end of file
      hole = l.startsWith('!');
      ring = [];
      continue;
    }
    if (l === 'END') {
      if (ring.length >= 3) {
        if (ring[0][0] !== ring.at(-1)[0] || ring[0][1] !== ring.at(-1)[1]) ring.push(ring[0]);
        if (hole && polygons.length) polygons.at(-1).holes.push(ring);
        else if (!hole) polygons.push({ outer: ring, holes: [] });
      }
      ring = null;
      continue;
    }
    const [x, y] = l.split(/\s+/).map(Number);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`Bad coordinate on line ${i + 1}: ${l}`);
    ring.push([x, y]);
  }
  if (!polygons.length) throw new Error('No polygon found in the .poly file');
  return polygons;
}

/** DATA-017: the region's outline, a GeoJSON MultiPolygon of every area's polygons, and its bounding box. */
export function outline(polys) {
  const coordinates = polys.flat().map((p) => [p.outer, ...p.holes]);
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const poly of coordinates) for (const [x, y] of poly[0]) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
  const r2 = (v) => Math.round(v * 100) / 100;
  return { geojson: { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates } }, bbox: [r2(w), r2(s), r2(e), r2(n)] };
}

/** DATA-019: land area of an outline in km², on a sphere, adding outer rings and subtracting holes. Overlaps between areas count twice. */
export function areaKm2(geojson) {
  const R = 6371.0088;
  const ring = (c) => {
    let a = 0;
    for (let i = 0; i < c.length - 1; i++) {
      const [x1, y1] = c[i], [x2, y2] = c[i + 1];
      a += (x2 - x1) * Math.PI / 180 * (2 + Math.sin(y1 * Math.PI / 180) + Math.sin(y2 * Math.PI / 180));
    }
    return Math.abs(a * R * R / 2);
  };
  return geojson.geometry.coordinates.reduce((sum, [outer, ...holes]) => sum + ring(outer) - holes.reduce((h, c) => h + ring(c), 0), 0);
}

/** DATA-019: the basemap's highest zoom: 14 for a region over 500,000 km² (a placeholder threshold), otherwise 15. */
export const basemapMaxZoom = (km2) => (km2 > 500_000 ? 14 : 15);

/** WEB-028: grid spacings tried, finest first, in points per degree. 400 is DATA-006's spacing; the others are placeholders. */
export const GRID_SPACINGS = [400, 300, 200, 150, 100];

/**
 * WEB-028: the finest elevation grid spacing whose grid has at most maxCells points. The file holds about one byte
 * per point after compression and the browser two bytes, so 8 million points keeps the download under 12 MB
 * and the memory near 16 MB (both estimates from Colorado's 4.5 million points and 4.6 MB file).
 */
export function gridPerDegree(bbox, maxCells = 8_000_000) {
  const [w, s, e, n] = bbox;
  const cells = (k) => (Math.round((e - w) * k) + 1) * (Math.round((n - s) * k) + 1);
  return GRID_SPACINGS.find((k) => cells(k) <= maxCells) ?? GRID_SPACINGS.at(-1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'env') {
    const m = JSON.parse(readFileSync(args[0], 'utf8'));
    const problems = checkManifest(m);
    if (problems.length) { console.error(`${args[0]}:\n  ${problems.join('\n  ')}`); process.exit(1); }
    for (const [k, v] of Object.entries(buildEnv(m))) console.log(`${k}=${v}`);
  } else if (cmd === 'outline') {
    const [out, ...polys] = args;
    const o = outline(polys.map((p) => parsePoly(readFileSync(p, 'utf8'))));
    writeFileSync(out, JSON.stringify(o.geojson));
    const km2 = areaKm2(o.geojson);
    console.log(`BBOX=${o.bbox.join(',')}`);
    console.log(`AREA_KM2=${Math.round(km2)}`);
    console.log(`BASEMAP_DEFAULT_MAXZOOM=${basemapMaxZoom(km2)}`);
    console.log(`GRID_PER_DEGREE=${gridPerDegree(o.bbox)}`);
  } else {
    console.error('Usage: region-manifest.mjs env <manifest> | outline <out.geojson> <area.poly>...');
    process.exit(2);
  }
}
