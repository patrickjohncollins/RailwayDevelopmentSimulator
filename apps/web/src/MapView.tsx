// The map: basemap, OSM railways, towns, population spikes and the user's proposal, plus drawing and editing (WEB-002 to WEB-007,
// WEB-012, WEB-017), hillshade and 3D terrain (WEB-018, WEB-019, WEB-026) and tunnels and viaducts (WEB-020).
import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, MapGeoJSONFeature } from 'maplibre-gl';
import type { Feature } from 'geojson';
import { Protocol } from 'pmtiles';
// MapLibre 6 loads its worker from a separate file; Vite copies it into the build next to the app.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { MODES, analyzeLine, km, skey, type Line, type ModeId, type Proposal, type Region, type Station } from '@rds/engine';
import { addBend, freehandVia, linePath, moveBend, moveStation, removeBend, removeStation, segmentPath, insertStation } from './lib/bends.ts';
import { previewSegment, type Tool } from './lib/preview.ts';
import { catchment, circle } from './lib/cards.ts';
import { WORLD } from './lib/dataFiles.ts';
import { proposalBounds } from './lib/world.ts';
import { buildStyle, hillshadeLayer, RAIL_LAYERS, skyFor, terrainSource, TERRAIN_EXAGGERATION } from './mapStyle.ts';
import { prefersDark } from './theme.ts';
import { lineSlices, viewForKey } from './lib/terrain.ts';
import { snap, type Candidate } from './lib/snap.ts';
import { stationKind, stationTitle } from './lib/labels.ts';
import { placeLines, type LoadedRegion } from './lib/region.ts';
import { spikeFeatures, SPIKE_PITCH } from './lib/spikes.ts';
import { declutter, spikeRadiusPx, townRadiusPx } from './lib/declutter.ts';
import { overlayFeatures, type Overlay } from './lib/compare.ts';
import { STATUS_LABEL, servicesAttribution, type Project, type ServiceFeed, type ServiceLine } from './lib/services.ts';

let protocolAdded = false;
maplibregl.setWorkerUrl(workerUrl);

export interface HoverInfo { x: number; y: number; html: { title: string; lines: string[]; warn?: boolean } }

interface Props {
  region: LoadedRegion;
  proposal: Proposal;
  sel: number;
  drawing: number;
  fitKey: number;
  spikes: boolean;
  /** WEB-018: the region has terrain tiles, and whether the 3D view is on. */
  hasTerrain: boolean;
  terrain3d: boolean;
  /** UI-022: the app's theme; the map restyles in place when it changes. */
  dark: boolean;
  /** SVC-010: today's services to draw (empty when switched off). */
  existing: ServiceLine[];
  feeds: ServiceFeed[];
  /** SVC-014, SVC-016: lines under construction, shown when `planned` is on; `servicesOn` shows hand-entered lines running today. */
  servicesOn: boolean;
  projects: Project[];
  planned: boolean;
  onAdoptProject(i: number): void;
  /** UI-024: other proposals shown beside the open one. */
  overlays: Overlay[];
  /** UI-001: the active map tool. */
  tool: Tool;
  /** UI-001: a click with a line tool and no line being drawn starts a new line at s. */
  onStartLine(s: Station): void;
  /** UI-004, UI-005: open the station card (by SIM-009 key) or the line card. */
  onCard(c: { kind: 'station'; key: string } | { kind: 'line'; li: number }): void;
  onAddStation(s: Station): void;
  onFinish(): void;
  onSelect(i: number): void;
  /** One undoable edit to line li: moving or inserting a station, or a bend point change (WEB-012, WEB-016). */
  onEditLine(li: number, line: Line): void;
  onHover(h: HoverInfo | null): void;
}

const TILT_3D = 45, MAX_DRAW_PITCH = 50; // WEB-018, WEB-019: 3D starts at 45°; drawing works up to the spikes view's 50°
const TILT_HINT = { title: 'Tilt the map down to draw', lines: [`Drawing works up to ${MAX_DRAW_PITCH}° of tilt`] };
const money = (m: number) => (m >= 1000 ? '$' + (m / 1000).toFixed(1) + 'B' : '$' + Math.round(m) + 'M');
const LINE_TOOLS: Tool[] = ['hsr', 'reg', 'tram', 'brt', 'cable'];
const compactAttribution = () => innerWidth < 900; // UI-022: placeholder breakpoint, matches UI-020
/** UI-006: the model's people first, then town centres inside the circle, in words when there are none. */
const catchmentLines = (c: { radius: number; covered: number; towns: number; model: number }) => [
  `About ${fmt(c.model)} people for a station here (model)`,
  c.towns ? `${fmt(c.covered)} people in ${c.towns} ${c.towns === 1 ? 'town' : 'towns'} centred within ${c.radius} km` : `No town centre within ${c.radius} km`,
];
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
/** UI-006: the mode whose catchment the cursor shows, or null when no station is being placed. */
function placingMode(P: Props): ModeId | null {
  if (P.drawing >= 0) return P.proposal.lines[P.drawing]?.mode ?? null;
  if (P.tool === 'hsr' || P.tool === 'reg' || P.tool === 'tram' || P.tool === 'brt' || P.tool === 'cable') return P.tool;
  if (P.tool === 'station' && P.sel >= 0) return P.proposal.lines[P.sel]?.mode ?? null;
  return null;
}
const OSM_DIMMED = 0.45; // UI-018: placeholder
const HIT_PX = 6; // UI-026: placeholder
const MIN_ZOOM = WORLD ? 1 : 3; // WEB-002: far enough out to see the region within its continent; WLD-001: the whole Earth
const EDIT_LAYERS = ['proposal-bends', 'proposal-stations', 'proposal-lines', 'proposal-tunnels'];

/** UI-026: features under the pointer or, failing that, within HIT_PX of it, so thin lines are easy to click. */
function featuresNear(map: maplibregl.Map, pt: maplibregl.Point, layers: string[]): MapGeoJSONFeature[] {
  const at = map.queryRenderedFeatures(pt, { layers });
  if (at.length) return at;
  return map.queryRenderedFeatures([[pt.x - HIT_PX, pt.y - HIT_PX], [pt.x + HIT_PX, pt.y + HIT_PX]], { layers });
}

export function MapView(props: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const attrRef = useRef<maplibregl.AttributionControl | null>(null); // SVC-007
  const live = useRef(props);
  live.current = props;
  const ready = useRef(false);
  // A press on the selected line becomes a bend point once the pointer moves (WEB-016); a click inserts a station.
  type Drag = { kind: 'free'; li: number; pts: { lon: number; lat: number }[] } | { kind: 'station'; li: number; si: number; x: number; y: number } | { kind: 'press'; li: number; x: number; y: number }
    | { kind: 'bend'; li: number; si: number; bi: number; line: Line; moved: boolean };
  const drag = useRef<Drag | null>(null);
  const osmOpacity = useRef(new Map<string, number>()); // UI-018: each OSM layer's own opacity
  const shownDark = useRef(false); // UI-022: the theme the map is painted in

  // Create the map once.
  useEffect(() => {
    if (!protocolAdded) { maplibregl.addProtocol('pmtiles', new Protocol().tile); protocolAdded = true; }
    const { region, proposal } = live.current;
    shownDark.current = prefersDark(); // UI-022: applyTheme repaints the map when the theme changes
    // WLD-016: on the Earth, a proposal opened from a link or the browser opens fitted to its lines
    const start = (WORLD && proposalBounds(proposal.lines)) || (region.bbox as [number, number, number, number]);
    const map = new maplibregl.Map({
      container: el.current!, style: buildStyle(shownDark.current), bounds: start, fitBoundsOptions: { padding: 40, maxZoom: 12 },
      minZoom: MIN_ZOOM, maxZoom: 16, maxPitch: 60, dragRotate: false, pitchWithRotate: true, // WEB-018, WEB-026: right-drag rotates and tilts once 3D enables it
      attributionControl: false, // SVC-007: added below, and replaced when today's services change
    });
    map.touchZoomRotate.disableRotation();
    map.touchPitch.disable();
    map.keyboard.disableRotation(); // WEB-026: Shift and the arrow keys rotate only in 3D
    map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: false }), 'top-right'); // WEB-026: the compass shows only in 3D (CSS)
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    mapRef.current = map;
    attrRef.current = new maplibregl.AttributionControl({ compact: compactAttribution() }); // UI-022
    map.addControl(attrRef.current);

    map.on('load', () => {
      ready.current = true;
      applyTheme(); // UI-022: in case the theme changed while the map loaded
      applyTerrain();
      drawTowns();
      drawProposal();
      showSpikes();
      drawServices();
    });
    map.on('zoomend', () => { drawTowns(); if (live.current.spikes) buildSpikes(); }); // WEB-017, UI-025

    const candidates = (pt: maplibregl.Point) => {
      const b = map.getBounds(), near = (s: { lon: number; lat: number }) => b.contains([s.lon, s.lat]);
      const toCand = (station: Station): Candidate => { const q = map.project([station.lon, station.lat]); return { station, x: q.x, y: q.y }; };
      const r = live.current.region, prop = live.current.proposal;
      const osm = r.stations.filter(near).map((s) => toCand({ id: s.id, name: s.name, lon: s.lon, lat: s.lat }));
      const towns = r.places.filter(near).map((p) => toCand({ id: p.id, name: p.n, lon: p.lon, lat: p.lat }));
      const props = prop.lines.flatMap((l) => l.st).map(toCand);
      const ll = map.unproject(pt);
      let nearest = r.places[0], nd = Infinity;
      for (const p of r.places) { const d = km(p, { lon: ll.lng, lat: ll.lat }); if (d < nd) { nd = d; nearest = p; } }
      const freeStops = prop.lines.flatMap((l) => l.st).filter((s) => !s.id).length;
      return snap({ click: { x: pt.x, y: pt.y, lon: ll.lng, lat: ll.lat }, osmStations: osm, towns, proposalStations: props, nearestPlaceName: nearest?.n ?? 'Stop', freeStopCount: freeStops });
    };

    const lineDetails = (f: MapGeoJSONFeature) => {
      const p = f.properties || {};
      const rows = [['Operator', p.operator], ['Usage', p.usage || p.service], ['Type', p.railway], ['Gauge', p.gauge && `${p.gauge} mm`], ['Electrified', p.electrified], ['Max speed', p.maxspeed]]
        .filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
      return { title: p.name || 'Unnamed railway', lines: rows.length ? rows : ['No further details'] };
    };

    map.on('mousemove', (e) => {
      const P = live.current;
      const D = drag.current;
      if (D?.kind === 'station') {
        if (Math.hypot(e.point.x - D.x, e.point.y - D.y) < 4) return;
        const s = candidates(e.point).station;
        setFeatures(map, P.proposal, P.sel, P.region, { li: D.li, line: moveStation(P.proposal.lines[D.li], D.si, s) });
        return;
      }
      if (D?.kind === 'free') { // UI-008
        D.pts.push({ lon: e.lngLat.lng, lat: e.lngLat.lat });
        const L = P.proposal.lines[D.li];
        (map.getSource('preview') as GeoJSONSource)?.setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: [...D.pts.map((q) => [q.lon, q.lat])] }, properties: { color: L.color || MODES[L.mode].col } });
        return;
      }
      if (D?.kind === 'press') {
        if (Math.hypot(e.point.x - D.x, e.point.y - D.y) < 4) return;
        const L = P.proposal.lines[D.li], si = nearestSegment(map, L, new maplibregl.Point(D.x, D.y));
        const r = addBend(L, si, { lon: e.lngLat.lng, lat: e.lngLat.lat });
        drag.current = { kind: 'bend', li: D.li, si, bi: r.bi, line: r.line, moved: true };
        setFeatures(map, P.proposal, P.sel, P.region, { li: D.li, line: r.line });
        return;
      }
      if (D?.kind === 'bend') {
        D.line = moveBend(D.line, D.si, D.bi, { lon: e.lngLat.lng, lat: e.lngLat.lat });
        D.moved = true;
        setFeatures(map, P.proposal, P.sel, P.region, { li: D.li, line: D.line });
        return;
      }
      const pm = placingMode(P), csrc = map.getSource('catchment') as GeoJSONSource | undefined;
      let reach: string[] = [];
      if (pm && map.getPitch() <= MAX_DRAW_PITCH) { // UI-006
        const at = candidates(e.point).station, c = catchment(at, pm, P.region);
        csrc?.setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circle(at, c.radius)] }, properties: { color: MODES[pm].col } });
        reach = catchmentLines(c); // UI-006
      } else csrc?.setData({ type: 'FeatureCollection', features: [] });
      if (P.drawing >= 0 && map.getPitch() > MAX_DRAW_PITCH) { P.onHover({ x: e.point.x, y: e.point.y, html: TILT_HINT }); return; } // WEB-019
      if (P.drawing >= 0) {
        const L = P.proposal.lines[P.drawing], s = candidates(e.point).station, last = L?.st.at(-1);
        (map.getSource('preview') as GeoJSONSource)?.setData(last ? { type: 'Feature', geometry: { type: 'LineString', coordinates: [[last.lon, last.lat], [s.lon, s.lat]] }, properties: { color: L.color || MODES[L.mode].col } } : { type: 'FeatureCollection', features: [] });
        const pv = previewSegment(L, s, P.region); // UI-002, UI-003
        const lines = pv ? [
          `${pv.seg.len.toFixed(1)} km, ${pv.seg.time.toFixed(0)} min, steepest ${(pv.seg.grade * 100).toFixed(1)}%`,
          `Segment ${money(pv.seg.cost)}${pv.seg.tunnel > 0.05 ? `, ${pv.seg.tunnel.toFixed(1)} km tunnel` : ''}${(pv.seg.viaduct ?? 0) > 0.05 ? `, ${pv.seg.viaduct!.toFixed(1)} km viaduct` : ''}`,
          ...(pv.seg.ex > 0.4 ? ['Reuses an existing corridor'] : []),
          `Line total ${money(pv.total)} with this station`,
          ...reach,
          ...pv.warnings.map((w) => '⚠ ' + w),
        ] : ['Click to place the first station', ...reach];
        P.onHover({ x: e.point.x, y: e.point.y, html: { title: s.name, lines, warn: !!pv?.warnings.length } });
        return;
      }
      if (LINE_TOOLS.includes(P.tool)) { // UI-001: the next click starts a line
        P.onHover({ x: e.point.x, y: e.point.y, html: { title: candidates(e.point).station.name, lines: [`Click to start a ${MODES[P.tool as keyof typeof MODES].n.toLowerCase()} line here`, ...reach] } });
        return;
      }
      const layers = ['proposal-bends', 'proposal-stations', 'proposal-lines', 'proposal-tunnels', 'towns', ...(P.spikes ? ['spikes'] : []), 'stations', 'project-lines', 'existing-lines'];
      const f = featuresNear(map, e.point, layers)[0]; // UI-026
      map.getCanvas().style.cursor = f ? 'pointer' : P.tool !== 'select' ? 'crosshair' : '';
      if (P.tool === 'remove' && f && (f.layer.id === 'proposal-bends' || f.layer.id === 'proposal-stations') && f.properties.li === P.sel) {
        P.onHover({ x: e.point.x, y: e.point.y, html: { title: f.layer.id === 'proposal-bends' ? 'Bend point' : f.properties.name, lines: ['Click to remove'] } });
      } else if (P.tool === 'station' && P.sel >= 0) {
        P.onHover({ x: e.point.x, y: e.point.y, html: { title: candidates(e.point).station.name, lines: ['Click to add a station', ...reach] } });
      } else if (P.sel < 0 && !f?.layer.id.startsWith('proposal') && (P.tool === 'station' || P.tool === 'bend' || P.tool === 'remove')) {
        P.onHover({ x: e.point.x, y: e.point.y, html: { title: 'Select a line first', lines: ['Click one of your lines to work on it'] } });
      } else if (f?.layer.id === 'proposal-bends') {
        P.onHover({ x: e.point.x, y: e.point.y, html: { title: 'Bend point', lines: ['Trains pass without stopping', 'Drag to move, double-click to remove'] } });
      } else if (f?.layer.id === 'towns' || f?.layer.id === 'spikes') {
        const p = P.region.places.find((x) => x.id === f.properties.id);
        if (p) P.onHover({ x: e.point.x, y: e.point.y, html: { title: p.n, lines: placeLines(p, P.region.popSources) } });
      } else if (f?.layer.id === 'stations') {
        P.onHover({ x: e.point.x, y: e.point.y, html: { title: stationTitle(f.properties.name), lines: [stationKind(f.properties.railway)] } });
      } else P.onHover(null);
    });

    map.boxZoom.disable(); // UI-008: Shift-drag draws a freehand path instead of zooming to a box
    let skipClick = false;
    map.on('mousedown', (e) => {
      const P = live.current;
      if (P.drawing >= 0 && e.originalEvent.shiftKey && P.proposal.lines[P.drawing]?.st.length && map.getPitch() <= MAX_DRAW_PITCH) { // UI-008
        e.preventDefault();
        drag.current = { kind: 'free', li: P.drawing, pts: [{ lon: e.lngLat.lng, lat: e.lngLat.lat }] };
        return;
      }
      if ((e.originalEvent.ctrlKey || e.originalEvent.metaKey) && P.drawing < 0) return; // UI-008: Ctrl-click removes, never drags
      if (P.drawing >= 0 || P.sel < 0 || P.tool === 'remove' || LINE_TOOLS.includes(P.tool)) return;
      const f = featuresNear(map, e.point, EDIT_LAYERS).find((x) => x.properties.li === P.sel);
      if (!f) return;
      if (map.getPitch() > MAX_DRAW_PITCH) { P.onHover({ x: e.point.x, y: e.point.y, html: TILT_HINT }); return; } // WEB-019
      e.preventDefault(); // keep the map still while editing the selected line
      const li = P.sel;
      if (f.layer.id === 'proposal-bends') drag.current = { kind: 'bend', li, si: f.properties.si, bi: f.properties.bi, line: P.proposal.lines[li], moved: false };
      else if (f.layer.id === 'proposal-stations') drag.current = { kind: 'station', li, si: f.properties.si, x: e.point.x, y: e.point.y };
      else drag.current = { kind: 'press', li, x: e.point.x, y: e.point.y };
      if (drag.current.kind !== 'press') map.getCanvas().style.cursor = 'grabbing';
    });
    map.on('mouseup', (e) => {
      const D = drag.current, P = live.current;
      drag.current = null;
      if (D?.kind === 'free') { // UI-008: the path becomes bend points (200 m apart) to a station where the drag ends
        const L = P.proposal.lines[D.li], last = L?.st.at(-1);
        if (!L || !last || D.pts.length < 3) return;
        skipClick = true;
        const s = candidates(e.point).station, st = [...L.st];
        st[st.length - 1] = { ...last, via: freehandVia([...D.pts, s], 0.2, last) };
        if (!st[st.length - 1].via!.length) delete st[st.length - 1].via;
        P.onEditLine(D.li, { ...L, st: [...st, s] });
        return;
      }
      if (!D || D.kind === 'press') return;
      if (D.kind === 'station') { // UI-004: a click without a drag opens the card and leaves the station where it is
        if (Math.hypot(e.point.x - D.x, e.point.y - D.y) >= 4) P.onEditLine(D.li, moveStation(P.proposal.lines[D.li], D.si, candidates(e.point).station));
        else setFeatures(map, P.proposal, P.sel, P.region);
      }
      else if (D.moved) P.onEditLine(D.li, D.line);
    });
    map.on('dblclick', 'proposal-bends', (e) => {
      const P = live.current, f = e.features?.find((x) => x.properties.li === P.sel);
      if (!f) return;
      e.preventDefault(); // no double-click zoom
      P.onEditLine(P.sel, removeBend(P.proposal.lines[P.sel], f.properties.si, f.properties.bi));
    });

    map.on('click', (e) => {
      const P = live.current;
      if (skipClick) { skipClick = false; return; } // UI-008: the freehand drag already placed its station
      const ctrl = e.originalEvent.ctrlKey || e.originalEvent.metaKey;
      if (ctrl && P.drawing < 0 && P.sel >= 0) { // UI-008: Ctrl-click (Cmd-click) removes a station or bend point of the selected line
        const hit = featuresNear(map, e.point, ['proposal-bends', 'proposal-stations']).find((x) => x.properties.li === P.sel);
        const L = P.proposal.lines[P.sel];
        if (hit?.layer.id === 'proposal-bends') P.onEditLine(P.sel, removeBend(L, hit.properties.si, hit.properties.bi));
        else if (hit?.layer.id === 'proposal-stations') P.onEditLine(P.sel, removeStation(L, hit.properties.si));
        if (hit) return;
      }
      if (P.drawing >= 0) {
        if (map.getPitch() > MAX_DRAW_PITCH) return; // WEB-019: the hover tip already asks to tilt down
        const s = candidates(e.point).station, L = P.proposal.lines[P.drawing], last = L.st.at(-1);
        if (last && last.name === s.name && Math.abs(last.lon - s.lon) < 1e-6) P.onFinish();
        else P.onAddStation(s);
        return;
      }
      if (map.getPitch() > MAX_DRAW_PITCH && P.tool !== 'select') { P.onHover({ x: e.point.x, y: e.point.y, html: TILT_HINT }); return; } // WEB-019
      if (LINE_TOOLS.includes(P.tool)) { P.onStartLine(candidates(e.point).station); return; } // UI-001
      if (P.tool !== 'select') { // UI-001: station, bend and remove tools work on the selected line
        const hit = featuresNear(map, e.point, EDIT_LAYERS);
        const mine = hit.find((x) => x.properties.li === P.sel), other = hit.find((x) => x.properties.li !== P.sel);
        if (!mine && other) { P.onSelect(other.properties.li as number); return; }
        if (P.sel < 0) return;
        const L = P.proposal.lines[P.sel], onLine = mine && (mine.layer.id === 'proposal-lines' || mine.layer.id === 'proposal-tunnels');
        if (P.tool === 'station') {
          const s = candidates(e.point).station;
          P.onEditLine(P.sel, onLine ? insertStation(L, nearestSegment(map, L, e.point), s) : { ...L, st: [...L.st, s] });
        } else if (P.tool === 'bend' && onLine) {
          P.onEditLine(P.sel, addBend(L, nearestSegment(map, L, e.point), { lon: e.lngLat.lng, lat: e.lngLat.lat }).line);
        } else if (P.tool === 'remove' && mine?.layer.id === 'proposal-bends') {
          P.onEditLine(P.sel, removeBend(L, mine.properties.si, mine.properties.bi));
        } else if (P.tool === 'remove' && mine?.layer.id === 'proposal-stations') {
          P.onEditLine(P.sel, removeStation(L, mine.properties.si));
        }
        return;
      }
      const hits = featuresNear(map, e.point, ['proposal-bends', 'proposal-stations', 'proposal-lines', 'proposal-tunnels', 'project-lines', 'project-stations', 'overlay-lines', 'overlay-stations', 'existing-lines', 'existing-stations', 'rail-construction', ...RAIL_LAYERS]); // UI-026
      const f = hits[0];
      if (!f || f.layer.id === 'proposal-bends') return;
      if (f.layer.id === 'proposal-lines' || f.layer.id === 'proposal-tunnels') {
        const li = f.properties.li as number;
        if (li === P.sel) {
          if (map.getPitch() > MAX_DRAW_PITCH) { P.onHover({ x: e.point.x, y: e.point.y, html: TILT_HINT }); return; } // WEB-019
          // WEB-012: click on the selected line inserts a station into the nearest segment (WEB-016 splits its bends).
          const L = P.proposal.lines[li];
          P.onEditLine(li, insertStation(L, nearestSegment(map, L, e.point), candidates(e.point).station));
        } else { P.onSelect(li); P.onCard({ kind: 'line', li }); } // UI-005
        return;
      }
      if (f.layer.id === 'proposal-stations') { // UI-004
        const li = f.properties.li as number, s = P.proposal.lines[li]?.st[f.properties.si as number];
        P.onSelect(li);
        if (s) P.onCard({ kind: 'station', key: skey(s) });
        return;
      }
      // SVC-010, SVC-016: details of today's services and planned projects; text only (SHR-004).
      let d = lineDetails(f), link: string | null = null, adopt: number | null = null;
      if (f.layer.id.startsWith('existing')) {
        const L = P.existing[f.properties.xi as number], feed = P.feeds.find((x) => x.id === L?.feed);
        if (L) d = { title: L.name, lines: [`${L.agency} · today's service`, `${L.base!.hw >= 240 && L.trips <= 1 ? 'One train a day' : `Every ${L.base!.hw} min`} for ${L.base!.hours} h a day (${L.trips} trips)`, feed?.label ?? ''] };
        link = feed?.terms ?? null;
      } else if (f.layer.id.startsWith('project')) {
        const pi = f.properties.pi as number, pr = P.projects[pi];
        if (pr) {
          d = { title: pr.name, lines: [`${STATUS_LABEL[pr.status]}${pr.opens ? `, expected ${pr.opens}` : ''}`, pr.st.map((s) => s.name).join(', '), ...(pr.note ? [pr.note] : []), ...(pr.placeholder ? ['Headway is a placeholder'] : [])] };
          link = pr.source || null; adopt = pr.status === 'construction' ? null : pi; // SVC-018: a line under construction is already in the baseline
        }
      } else if (f.layer.id.startsWith('overlay')) { // UI-024: names only, as text
        d = { title: String(f.properties.name ?? ''), lines: ['Shown for comparison; not scored'] };
      } else if (f.layer.id === 'rail-construction') {
        d = { ...d, lines: [f.layer.id === 'rail-construction' ? 'Under construction (OpenStreetMap)' : '', ...d.lines.filter((x) => !x.startsWith('Type'))] };
      }
      const box = document.createElement('div'), h = document.createElement('strong');
      h.textContent = d.title; box.append(h);
      for (const l of d.lines) { if (!l) continue; const p = document.createElement('div'); p.textContent = l; box.append(p); }
      if (link && /^https:\/\//.test(link)) { const a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = f.layer.id.startsWith('project') ? 'Source' : 'Data terms'; box.append(a); }
      let popup: maplibregl.Popup | null = null;
      if (adopt !== null) {
        const b = document.createElement('button'), pi = adopt; b.textContent = 'Add to my proposal'; b.className = 'popbtn';
        b.addEventListener('click', () => { live.current.onAdoptProject(pi); popup?.remove(); });
        box.append(b);
      }
      popup = new maplibregl.Popup({ maxWidth: '260px' }).setLngLat(e.lngLat).setDOMContent(box).addTo(map);
    });
    map.on('mouseout', () => { live.current.onHover(null); (map.getSource('catchment') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: [] }); });
    return () => map.remove();
  }, []);

  /** WEB-018: hillshade once the region's terrain tiles are known to exist. */
  function applyTerrain() {
    const map = mapRef.current;
    if (!map || !ready.current || !live.current.hasTerrain || map.getSource('terrain')) return;
    map.addSource('terrain', terrainSource());
    map.addSource('terrain-hillshade', terrainSource());
    const before = map.getStyle().layers.find((l) => l.id.startsWith('roads') || l.id.startsWith('rail-'))?.id;
    map.addLayer(hillshadeLayer(live.current.dark), before);
    apply3d();
  }
  /** WEB-018, WEB-026: 3D terrain on or off. In 3D the mouse and two fingers rotate and tilt; the flat map stays north-up. */
  function apply3d() {
    const map = mapRef.current;
    if (!map || !map.getSource('terrain')) return;
    const on = live.current.terrain3d;
    const dr = map.dragRotate as unknown as { _mouseRoll?: { disable(): void } };
    map.getContainer().classList.toggle('rot3d', on); // WEB-026: shows the compass
    if (on) {
      map.setTerrain({ source: 'terrain', exaggeration: TERRAIN_EXAGGERATION });
      map.dragRotate.enable();
      dr._mouseRoll?.disable(); // WEB-026: rotate and tilt, but never roll
      map.touchZoomRotate.enableRotation();
      map.keyboard.enableRotation(); // WEB-026: with the map focused, MapLibre's own 15° and 10° steps
      map.touchPitch.enable();
      map.easeTo({ pitch: Math.max(TILT_3D, map.getPitch()), bearing: 0 });
    } else {
      map.setTerrain(null);
      map.dragRotate.disable();
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      map.touchPitch.disable();
      map.easeTo({ pitch: live.current.spikes ? SPIKE_PITCH : 0, bearing: 0 }); // WEB-017 keeps its own tilt
    }
  }
  /** UI-022: a theme change repaints every layer in place (the light and dark styles share layer ids), so sources, the view and 3D stay as they are. */
  function applyTheme() {
    const map = mapRef.current;
    if (!map || !ready.current) return;
    const dark = live.current.dark;
    if (shownDark.current === dark) return;
    shownDark.current = dark;
    const next = [...buildStyle(dark).layers, hillshadeLayer(dark)];
    const now = new Map(map.getStyle().layers.map((l) => [l.id, l]));
    for (const l of next) {
      const cur = now.get(l.id);
      if (!cur) continue;
      const paint = ('paint' in l ? l.paint : undefined) as Record<string, unknown> | undefined, old = ('paint' in cur ? cur.paint : undefined) as Record<string, unknown> | undefined;
      for (const k of new Set([...Object.keys(old ?? {}), ...Object.keys(paint ?? {})])) {
        if (JSON.stringify(old?.[k]) !== JSON.stringify(paint?.[k])) map.setPaintProperty(l.id, k as never, paint?.[k] as never);
      }
    }
    map.setSky(skyFor(dark));
    drawServices(); // UI-018: puts back the OSM layers' dimming
  }
  useEffect(applyTheme, [props.dark]);
  useEffect(applyTerrain, [props.hasTerrain]);
  useEffect(apply3d, [props.terrain3d]);
  // WEB-026: Shift and the arrow keys rotate and tilt the 3D map, and N turns it north.
  useEffect(() => {
    if (!props.terrain3d) return;
    let target: { bearing: number; pitch: number } | null = null; // where the last key press is heading, so quick presses add up
    const onKey = (e: KeyboardEvent) => {
      const map = mapRef.current;
      if (!map || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
      if ((e.target as HTMLElement).getAttribute?.('role') === 'tab') return; // UI-014: arrow keys belong to the tab list
      const v = viewForKey(e.key, e.shiftKey, map.isMoving() && target ? target : { bearing: map.getBearing(), pitch: map.getPitch() });
      if (!v || (e.key !== 'n' && e.key !== 'N' && e.target instanceof Node && map.getCanvasContainer().contains(e.target))) return; // the focused map handles its own arrows
      e.preventDefault();
      target = v;
      map.easeTo({ ...v, duration: 300 });
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [props.terrain3d]);

  function drawProposal() {
    const map = mapRef.current;
    if (!map || !ready.current) return; // isStyleLoaded() is false while GeoJSON sources update
    setFeatures(map, live.current.proposal, live.current.sel, live.current.region);
    if (live.current.drawing < 0) (map.getSource('preview') as GeoJSONSource)?.setData({ type: 'FeatureCollection', features: [] });
    if (!placingMode(live.current)) (map.getSource('catchment') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: [] }); // UI-006
    map.getCanvas().style.cursor = live.current.drawing >= 0 || live.current.tool !== 'select' ? 'crosshair' : '';
  }
  useEffect(drawProposal, [props.proposal, props.sel, props.drawing, props.region, props.tool]);

  // SVC-010, SVC-014, SVC-016: today's services and planned lines.
  function drawServices() {
    const map = mapRef.current;
    if (!map || !ready.current) return;
    const { existing, projects, planned } = live.current;
    const ex: Feature[] = [];
    existing.forEach((l, xi) => {
      const color = l.color || MODES[l.mode].col;
      ex.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: linePath(l.st) }, properties: { xi, color, mode: l.mode } }); // UI-028: the mode marks cable lines
      l.st.forEach((s) => ex.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { xi, color } }));
    });
    (map.getSource('existing') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: ex });
    const pf: Feature[] = [];
    // SVC-016: projects under construction show with the construction control, hand-entered lines running today with
    // today's services; funded and proposed projects are not drawn (decision 0056), but open as proposals (SHR-005).
    projects.forEach((p, pi) => {
      if (!(p.status === 'construction' ? planned : p.status === 'existing' ? live.current.servicesOn : false)) return;
      const color = MODES[p.mode].col;
      pf.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: linePath(p.st) }, properties: { pi, color, status: p.status } });
      p.st.forEach((s) => pf.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { pi, color } }));
    });
    (map.getSource('projects') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: pf });
    (map.getSource('overlays') as GeoJSONSource | undefined)?.setData(overlayFeatures(live.current.overlays) as never); // UI-024
    map.setLayoutProperty('rail-construction', 'visibility', planned ? 'visible' : 'none'); // SVC-014
    // UI-018: while today's services are drawn, OpenStreetMap railways step back so the services read above them.
    // WLD-017: not on the Earth, where most railways have no services drawn over them.
    for (const id of RAIL_LAYERS) {
      if (!osmOpacity.current.has(id)) osmOpacity.current.set(id, (map.getPaintProperty(id, 'line-opacity') as number | undefined) ?? 1);
      map.setPaintProperty(id, 'line-opacity', osmOpacity.current.get(id)! * (existing.length && !WORLD ? OSM_DIMMED : 1));
    }
  }
  useEffect(drawServices, [props.existing, props.projects, props.planned, props.servicesOn, props.overlays]);

  // SVC-007: while today's services are drawn, the map's attribution names each agency's terms.
  const servicesCredit = props.existing.length ? servicesAttribution(props.feeds.filter((f) => props.existing.some((l) => l.feed === f.id))) : '';
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !attrRef.current) return;
    map.removeControl(attrRef.current);
    attrRef.current = new maplibregl.AttributionControl({ compact: compactAttribution(), ...(servicesCredit ? { customAttribution: servicesCredit } : {}) });
    map.addControl(attrRef.current);
    // WLD-017: the Earth's list of agencies would cover a phone's map, so it starts behind the control's (i) button.
    if (WORLD && servicesCredit && compactAttribution()) {
      const el = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
      el?.classList.remove('maplibregl-compact-show'); el?.removeAttribute('open');
    }
  }, [servicesCredit]);

  // WEB-017: clusters are rebuilt at the current zoom so they keep their screen size.
  /** UI-025: towns whose circles would overlap a larger town's are left out at this zoom. */
  function drawTowns() {
    const map = mapRef.current;
    if (!map) return;
    const places = declutter(live.current.region.places, map.getZoom(), townRadiusPx);
    (map.getSource('towns') as GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: places.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { id: p.id, name: p.n, pop: p.pop } })),
    });
  }
  function buildSpikes() {
    const map = mapRef.current;
    if (!map) return;
    const zoom = map.getZoom(), places = declutter(live.current.region.places, zoom, spikeRadiusPx); // UI-025
    (map.getSource('spikes') as GeoJSONSource | undefined)?.setData(spikeFeatures(places, zoom, map.getCenter().lat));
  }
  function showSpikes() {
    const map = mapRef.current;
    if (!map || !ready.current) return;
    const on = live.current.spikes;
    if (on) buildSpikes();
    map.setLayoutProperty('spikes', 'visibility', on ? 'visible' : 'none');
    map.easeTo({ pitch: on ? SPIKE_PITCH : live.current.terrain3d ? TILT_3D : 0, duration: 600 }); // WEB-018: 3D keeps its tilt
  }
  useEffect(showSpikes, [props.spikes]);
  useEffect(() => { if (props.fitKey) mapRef.current?.fitBounds(props.region.bbox as [number, number, number, number], { padding: 20 }); }, [props.fitKey]);

  return <div ref={el} className="map" role="application" aria-label="Map with railways, towns and your proposed lines" />;
}

/** The segment of line L whose path, bends included, passes nearest the screen point. */
function nearestSegment(map: maplibregl.Map, L: Line, pt: { x: number; y: number }): number {
  let best = 0, bd = Infinity;
  for (let i = 0; i < L.st.length - 1; i++) {
    const path = segmentPath(L.st[i], L.st[i + 1]).map((q) => map.project([q.lon, q.lat]));
    for (let k = 0; k < path.length - 1; k++) {
      const d = distToSeg(pt, path[k], path[k + 1]);
      if (d < bd) { bd = d; best = i; }
    }
  }
  return best;
}

function distToSeg(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function setFeatures(map: maplibregl.Map, proposal: Proposal, sel: number, region: Region, override?: { li: number; line: Line }) {
  const src = map.getSource('proposal') as GeoJSONSource | undefined;
  if (!src) return;
  const features: Feature[] = [];
  proposal.lines.forEach((l0, li) => {
    const l = override && override.li === li ? override.line : l0;
    const st: Station[] = l.mode === 'cable' ? l.st.map(({ via: _v, ...s }) => s) : l.st; // UI-028, SIM-043: a rope runs straight, whatever bend points it holds
    const color = l.color || MODES[l.mode].col, width = l.mode === 'tram' || l.mode === 'brt' || l.mode === 'cable' ? 4 : l.mode === 'hsr' ? 7 : 5.5, mode = l.mode; // UI-018
    const dim = sel >= 0 && sel !== li;
    if (st.length > 1 && region.elevation && l.mode !== 'cable') { // WEB-020: draw each segment as its surface, tunnel and viaduct runs
      for (const r of lineSlices(st, analyzeLine(l, region).segs)) features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: r.coords }, properties: { li, color, width, dim, mode, run: r.kind } });
    } else if (st.length > 1) features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: linePath(st) }, properties: { li, color, width, dim, mode } });
    st.forEach((s, si) => {
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { kind: 'station', li, si, color, mode: l.mode, name: s.name } });
      if (li === sel && si < st.length - 1) (s.via ?? []).forEach((q, bi) => features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: q }, properties: { kind: 'bend', li, si, bi, color } }));
    });
  });
  src.setData({ type: 'FeatureCollection', features });
}
