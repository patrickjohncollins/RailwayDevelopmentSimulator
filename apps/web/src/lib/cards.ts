// UI-004, UI-005 and UI-006: what the station card, line card and catchment preview show. DOM-free so tests can import it.
import { MODES, km, skey, urbanPop, type Line, type ModeId, type NetworkResult, type Proposal, type Region, type Station } from '@rds/engine';

/** UI-006: catchment radius per mode, km. Placeholders, not cited walk or drive access studies. */
export const CATCHMENT_KM: Record<ModeId, number> = { tram: 1, brt: 1, reg: 3, hsr: 10, bus: 1, cable: 1 };

export interface Catchment { radius: number; covered: number; towns: number; model: number }
/**
 * UI-006: people in towns whose centre lies within the mode's radius of p, and the people the model gives the station:
 * its shared catchment (SIM-034) when `model` is given, else what a station alone would draw there (the SIM-012 kernel).
 */
export function catchment(p: Station, mode: ModeId, region: Region, model?: number): Catchment {
  const radius = CATCHMENT_KM[mode];
  let covered = 0, towns = 0;
  for (const t of region.places) if (Math.abs(t.lat - p.lat) < radius / 100 && km(p, t) <= radius) { covered += t.pop; towns++; }
  return { radius, covered, towns, model: model ?? urbanPop(p, region) };
}

/** UI-006: a circle of radius km around p, as a GeoJSON ring of 64 points. */
export function circle(p: { lon: number; lat: number }, radius: number): [number, number][] {
  const dLat = radius / 111.32, dLon = dLat / Math.cos((p.lat * Math.PI) / 180);
  return Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * 2 * Math.PI; return [p.lon + dLon * Math.cos(a), p.lat + dLat * Math.sin(a)] as [number, number]; });
}

export interface StationCard {
  name: string; key: string;
  lines: { li: number; name: string; mode: ModeId; color: string }[];
  trips: number; transfers: boolean; cost: number; catchment: Catchment; comments: Proposal['comments'];
}
/** UI-004: everything the station card shows for the station with key k (SIM-009 skey). */
export function stationCard(k: string, proposal: Proposal, R: NetworkResult, region: Region): StationCard | null {
  const lines: StationCard['lines'] = [];
  let st: Station | undefined, cost = 0;
  proposal.lines.forEach((l, li) => {
    const s = l.st.find((x) => skey(x) === k);
    if (!s) return;
    st ??= s;
    lines.push({ li, name: l.name, mode: l.mode, color: l.color || MODES[l.mode].col });
    cost += MODES[l.mode].st; // SIM-008: each line pays for its own platform
  });
  if (!st) return null;
  const nk = R.joins?.get(k) ?? k; // SIM-035: a station joined to one of today's services has that station's key
  const trips = R.pairs.reduce((s, p) => s + (skey(p.a) === nk || skey(p.b) === nk ? p.T : 0), 0);
  const best = lines.reduce((m, x) => (CATCHMENT_KM[x.mode] > CATCHMENT_KM[m] ? x.mode : m), lines[0].mode);
  return { name: st.name, key: k, lines, trips, transfers: lines.length > 1, cost, catchment: catchment(st, best, region, R.catch.get(nk)?.pop), comments: proposal.comments.filter((c) => c.at === st!.name) };
}

/** UI-005: the comments pinned to a line. */
export const lineComments = (l: Line, proposal: Proposal) => proposal.comments.filter((c) => c.at === l.name);
