// The map: basemap, OSM railways, towns, population spikes and the user's proposal, plus drawing and editing (WEB-002 to WEB-007, WEB-012, WEB-016).
import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, MapGeoJSONFeature } from 'maplibre-gl';
import type { Feature } from 'geojson';
import { Protocol } from 'pmtiles';
// MapLibre 6 loads its worker from a separate file; Vite copies it into the build next to the app.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { MODES, km, seg, type Proposal, type Station } from '@rds/engine';
import { buildStyle } from './mapStyle.ts';
import { snap, type Candidate } from './lib/snap.ts';
import { placeLines, type LoadedRegion } from './lib/region.ts';
import { spikeFeatures, SPIKE_PITCH } from './lib/spikes.ts';

let protocolAdded = false;
maplibregl.setWorkerUrl(workerUrl);

export interface HoverInfo { x: number; y: number; html: { title: string; lines: string[] } }

interface Props {
  region: LoadedRegion;
  proposal: Proposal;
  sel: number;
  drawing: number;
  fitKey: number;
  spikes: boolean;
  onAddStation(s: Station): void;
  onFinish(): void;
  onSelect(i: number): void;
  onMoveStation(li: number, si: number, s: Station): void;
  onInsertStation(li: number, after: number, s: Station): void;
  onHover(h: HoverInfo | null): void;
}

const money = (m: number) => (m >= 1000 ? '$' + (m / 1000).toFixed(1) + 'B' : '$' + Math.round(m) + 'M');

export function MapView(props: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const live = useRef(props);
  live.current = props;
  const ready = useRef(false);
  const drag = useRef<{ li: number; si: number } | null>(null);

  // Create the map once.
  useEffect(() => {
    if (!protocolAdded) { maplibregl.addProtocol('pmtiles', new Protocol().tile); protocolAdded = true; }
    const { region } = live.current;
    const map = new maplibregl.Map({
      container: el.current!, style: buildStyle(), bounds: region.bbox as [number, number, number, number],
      minZoom: 6, maxZoom: 16, dragRotate: false, pitchWithRotate: false, attributionControl: { compact: false },
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    mapRef.current = map;

    map.on('load', () => {
      ready.current = true;
      (map.getSource('towns') as GeoJSONSource).setData({
        type: 'FeatureCollection',
        features: region.places.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { id: p.id, name: p.n, pop: p.pop } })),
      });
      drawProposal();
      showSpikes();
    });
    map.on('zoomend', () => { if (live.current.spikes) buildSpikes(); }); // WEB-016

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
      return { title: p.name || 'Unnamed railway', lines: rows.length ? rows : ['No further details in OpenStreetMap'] };
    };

    map.on('mousemove', (e) => {
      const P = live.current;
      if (drag.current) {
        const { li, si } = drag.current, s = candidates(e.point).station, L = P.proposal.lines[li];
        const st = L.st.map((x, i) => (i === si ? s : x));
        setFeatures(map, P.proposal, P.sel, { li, st });
        return;
      }
      if (P.drawing >= 0) {
        const L = P.proposal.lines[P.drawing], s = candidates(e.point).station, last = L?.st.at(-1);
        (map.getSource('preview') as GeoJSONSource)?.setData(last ? { type: 'Feature', geometry: { type: 'LineString', coordinates: [[last.lon, last.lat], [s.lon, s.lat]] }, properties: { color: L.color || MODES[L.mode].col } } : { type: 'FeatureCollection', features: [] });
        const lines = last ? (() => {
          const g = seg(last, s, L.mode, P.region);
          return [`${g.len.toFixed(0)} km, ${g.time.toFixed(0)} min, ${money(g.cost)}`, ...(g.tunnel ? [`${g.tunnel.toFixed(1)} km of tunnel (climb ${Math.round(g.climb)} m)`] : []), ...(g.ex > 0.4 ? ['Reuses an existing corridor'] : [])];
        })() : ['Click to place the first station'];
        P.onHover({ x: e.point.x, y: e.point.y, html: { title: s.name, lines } });
        return;
      }
      const layers = ['proposal-stations', 'proposal-lines', 'towns', ...(P.spikes ? ['spikes'] : []), 'stations'];
      const f = map.queryRenderedFeatures(e.point, { layers })[0];
      map.getCanvas().style.cursor = f ? 'pointer' : '';
      if (f?.layer.id === 'towns' || f?.layer.id === 'spikes') {
        const p = P.region.places.find((x) => x.id === f.properties.id);
        if (p) P.onHover({ x: e.point.x, y: e.point.y, html: { title: p.n, lines: placeLines(p, P.region.popSources) } });
      } else if (f?.layer.id === 'stations') {
        P.onHover({ x: e.point.x, y: e.point.y, html: { title: f.properties.name || 'Unnamed station', lines: [`OpenStreetMap ${f.properties.railway || 'station'}`] } });
      } else P.onHover(null);
    });

    map.on('mousedown', 'proposal-stations', (e) => {
      const P = live.current, f = e.features?.[0];
      if (P.drawing >= 0 || !f || f.properties.li !== P.sel) return;
      e.preventDefault();
      drag.current = { li: f.properties.li, si: f.properties.si };
      map.getCanvas().style.cursor = 'grabbing';
    });
    map.on('mouseup', (e) => {
      if (!drag.current) return;
      const { li, si } = drag.current;
      drag.current = null;
      live.current.onMoveStation(li, si, candidates(e.point).station);
    });

    map.on('click', (e) => {
      const P = live.current;
      if (P.drawing >= 0) {
        const s = candidates(e.point).station, L = P.proposal.lines[P.drawing], last = L.st.at(-1);
        if (last && last.name === s.name && Math.abs(last.lon - s.lon) < 1e-6) P.onFinish();
        else P.onAddStation(s);
        return;
      }
      const hits = map.queryRenderedFeatures(e.point, { layers: ['proposal-stations', 'proposal-lines', 'rail-main', 'rail-branch', 'rail-urban', 'rail-disused', 'rail-heritage', 'rail-abandoned', 'rail-siding', 'rail-other'] });
      const f = hits[0];
      if (!f) return;
      if (f.layer.id === 'proposal-lines') {
        const li = f.properties.li as number;
        if (li === P.sel) {
          // WEB-012: click on the selected line inserts a station into the nearest segment.
          const L = P.proposal.lines[li], s = candidates(e.point).station;
          let best = 0, bd = Infinity;
          for (let i = 0; i < L.st.length - 1; i++) {
            const a = map.project([L.st[i].lon, L.st[i].lat]), b = map.project([L.st[i + 1].lon, L.st[i + 1].lat]);
            const d = distToSeg(e.point, a, b);
            if (d < bd) { bd = d; best = i; }
          }
          P.onInsertStation(li, best, s);
        } else P.onSelect(li);
        return;
      }
      if (f.layer.id === 'proposal-stations') { P.onSelect(f.properties.li as number); return; }
      const d = lineDetails(f), box = document.createElement('div'), h = document.createElement('strong');
      h.textContent = d.title; box.append(h);
      for (const l of d.lines) { const p = document.createElement('div'); p.textContent = l; box.append(p); }
      new maplibregl.Popup({ maxWidth: '260px' }).setLngLat(e.lngLat).setDOMContent(box).addTo(map);
    });
    map.on('mouseout', () => live.current.onHover(null));
    return () => map.remove();
  }, []);

  function drawProposal() {
    const map = mapRef.current;
    if (!map || !ready.current) return; // isStyleLoaded() is false while GeoJSON sources update
    setFeatures(map, live.current.proposal, live.current.sel);
    if (live.current.drawing < 0) (map.getSource('preview') as GeoJSONSource)?.setData({ type: 'FeatureCollection', features: [] });
    map.getCanvas().style.cursor = live.current.drawing >= 0 ? 'crosshair' : '';
  }
  useEffect(drawProposal, [props.proposal, props.sel, props.drawing]);

  // WEB-016: columns are rebuilt at the current zoom so they keep their screen size.
  function buildSpikes() {
    const map = mapRef.current;
    if (!map) return;
    (map.getSource('spikes') as GeoJSONSource | undefined)?.setData(spikeFeatures(live.current.region.places, map.getZoom(), map.getCenter().lat));
  }
  function showSpikes() {
    const map = mapRef.current;
    if (!map || !ready.current) return;
    const on = live.current.spikes;
    if (on) buildSpikes();
    map.setLayoutProperty('spikes', 'visibility', on ? 'visible' : 'none');
    map.easeTo({ pitch: on ? SPIKE_PITCH : 0, duration: 600 });
  }
  useEffect(showSpikes, [props.spikes]);
  useEffect(() => { if (props.fitKey) mapRef.current?.fitBounds(props.region.bbox as [number, number, number, number], { padding: 20 }); }, [props.fitKey]);

  return <div ref={el} className="map" role="application" aria-label="Map of Colorado with railways, towns and your proposed lines" />;
}

function distToSeg(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function setFeatures(map: maplibregl.Map, proposal: Proposal, sel: number, override?: { li: number; st: Station[] }) {
  const src = map.getSource('proposal') as GeoJSONSource | undefined;
  if (!src) return;
  const features: Feature[] = [];
  proposal.lines.forEach((l, li) => {
    const st = override && override.li === li ? override.st : l.st;
    const color = l.color || MODES[l.mode].col, width = l.mode === 'tram' ? 3.5 : l.mode === 'hsr' ? 6 : 5;
    if (st.length > 1) features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: st.map((s) => [s.lon, s.lat]) }, properties: { li, color, width, dim: sel >= 0 && sel !== li } });
    st.forEach((s, si) => features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { li, si, color, mode: l.mode, name: s.name } }));
  });
  src.setData({ type: 'FeatureCollection', features });
}
