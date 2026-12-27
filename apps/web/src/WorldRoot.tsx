// Spec 011 One Earth, stage A: loads the world release and the hosted terrain around the proposal's lines, and keeps the
// engine's input for the whole Earth up to date as they arrive (WLD-001, WLD-003, WLD-005, WLD-008).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PMTiles } from 'pmtiles';
import type { Line } from '@rds/engine';
import { asset } from './mapStyle.ts';
import { WORLD_DIR, WORLD_SERVICES_DIR } from './lib/dataFiles.ts';
import { EMPTY_SERVICES, readWorldServices, type ServicesFile } from './lib/services.ts';
import type { LoadedRegion } from './lib/region.ts';
import {
  COARSE_TERRAIN_ZOOM, MAX_TERRAIN_TILES, RAIL_REACH_KM, TERRAIN_ZOOM, TILE_ZOOM,
  decodeTerrarium, earthRegion, pathPoints, tilesNear, type EngineTile, type TerrainTile,
} from './lib/world.ts';
import { MAPTERHORN_TERRAIN } from './lib/basemap.ts';

interface WorldFile { osmDate: string | null; tiles: { file: string; zoom: number; count: number } }

/** WLD-005: one Mapterhorn tile, decoded into heights, or null where there is none. */
async function terrainTile(z: number, x: number, y: number): Promise<TerrainTile | null> {
  const r = await fetch(MAPTERHORN_TERRAIN.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)));
  if (!r.ok) return null;
  const img = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  return decodeTerrarium(g.getImageData(0, 0, img.width, img.height).data, img.width);
}

export function WorldRoot({ render }: { render: (region: LoadedRegion, services: ServicesFile, onLines: (lines: Line[]) => void) => ReactNode }) {
  const [world, setWorld] = useState<WorldFile | null>(null);
  const [services, setServices] = useState<ServicesFile>(EMPTY_SERVICES);
  const [error, setError] = useState('');
  const archive = useRef<PMTiles | null>(null);
  const tiles = useRef(new Map<string, EngineTile | null>()); // null: requested, or empty
  const fine = useRef(new Map<string, TerrainTile | null>()), coarse = useRef(new Map<string, TerrainTile | null>());
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    // WLD-016: an older link that names a region opens the region site, where it was made, until stage B
    if (new URLSearchParams(location.search).has('region')) { location.replace('regions.html' + location.search + location.hash); return; }
    document.title = 'Railway Development Simulator'; // WLD-001: no region in the title
    fetch(asset(WORLD_DIR + 'world.json'))
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<WorldFile>; })
      .then((w) => { archive.current = new PMTiles(asset(WORLD_DIR + w.tiles.file)); setWorld(w); })
      .catch((e) => setError(`The world data could not be loaded (${e.message}). It is published by the "Build world data" workflow.`));
  }, []);

  // WLD-017: optional, as SVC-006; without them the map has no services and the control says so.
  useEffect(() => {
    const get = (f: string) => fetch(asset(WORLD_SERVICES_DIR + f)).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));
    Promise.all([get('services.json'), get('stations.json')])
      .then(([s, st]) => setServices(readWorldServices(s, st)))
      .catch((e) => console.info('No services for today:', e.message));
  }, []);

  // WLD-008: load every engine tile and terrain tile the lines need; tiles already held or requested are skipped.
  const onLines = useCallback((lines: Line[]) => {
    const pmt = archive.current;
    if (!pmt) return;
    const points = lines.flatMap((l) => pathPoints(l.st, 2));
    for (const k of tilesNear(points, RAIL_REACH_KM, TILE_ZOOM)) {
      if (tiles.current.has(k)) continue;
      tiles.current.set(k, null);
      const [x, y] = k.split('/').map(Number);
      pmt.getZxy(TILE_ZOOM, x, y)
        .then((r) => { if (r?.data) { tiles.current.set(k, JSON.parse(new TextDecoder().decode(r.data)) as EngineTile); bump(); } })
        .catch(() => {});
    }
    // WLD-005: coarse tiles cover every line, and detailed ones follow up to the cap.
    const load = (z: number, store: Map<string, TerrainTile | null>, cap: number) => {
      for (const k of tilesNear(points, 0.2, z)) {
        if (store.has(k)) continue;
        if (store.size >= cap) break;
        store.set(k, null);
        const [x, y] = k.split('/').map(Number);
        terrainTile(z, x, y).then((t) => { if (t) { store.set(k, t); bump(); } }).catch(() => {});
      }
    };
    load(COARSE_TERRAIN_ZOOM, coarse.current, Infinity);
    load(TERRAIN_ZOOM, fine.current, MAX_TERRAIN_TILES);
  }, [world, bump]);

  const region = useMemo(() => {
    if (!world) return null;
    const held = (m: Map<string, TerrainTile | null>) => new Map([...m].filter((e): e is [string, TerrainTile] => !!e[1]));
    return earthRegion(
      [...tiles.current.values()].filter((t): t is EngineTile => !!t),
      [{ z: TERRAIN_ZOOM, tiles: held(fine.current) }, { z: COARSE_TERRAIN_ZOOM, tiles: held(coarse.current) }],
      world.osmDate,
    );
  }, [world, version]);

  if (error) return <div className="loading" role="alert">{error}</div>;
  if (!region) return <div className="loading">Loading the map…</div>;
  return <>{render(region, services, onLines)}</>;
}
