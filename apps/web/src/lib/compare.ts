// UI-024: other proposals shown on the map beside the open one, each in its own colour, never scored.
import type { Line, Proposal } from '@rds/engine';
import { linePath } from './bends.ts';

/** UI-024: one colour per proposal in the list, by its place in the list, so ticking another does not recolour the rest. */
// Placeholder palette that avoids the mode colours (red, blue, green, orange), so a shown proposal never reads as a mode.
export const OVERLAY_COLORS = ['#7b3fa0', '#c2185b', '#6d4c41', '#8d6e00', '#00838f', '#5e35b1', '#ad1457', '#4e342e', '#827717', '#006064'];
export const overlayColor = (i: number): string => OVERLAY_COLORS[i % OVERLAY_COLORS.length];

/** UI-024: an entry in the proposal list: samples, Colorado drafts, real-world proposals and saved ones. */
export interface ListEntry { key: string; group: string; name: string; color: string }
export interface Overlay { key: string; name: string; color: string; lines: Line[] }

/** UI-024: the proposal list, in display order, each with its colour. */
export function proposalList(groups: { group: string; prefix: string; names: (string | null)[] }[]): ListEntry[] {
  const out: ListEntry[] = [];
  for (const g of groups) g.names.forEach((name, i) => { if (name != null) out.push({ key: g.prefix + i, group: g.group, name, color: overlayColor(out.length) }); });
  return out;
}

/** UI-024: the shown proposals other than the open one, as overlays with their list colours. */
export function overlaysFor(list: ListEntry[], shown: string[], active: string | null, get: (key: string) => Proposal | null): Overlay[] {
  return list.filter((e) => shown.includes(e.key) && e.key !== active).flatMap((e) => {
    const p = get(e.key);
    return p ? [{ key: e.key, name: e.name, color: e.color, lines: p.lines.filter((l) => l.st.length > 1) }] : [];
  });
}

type Feature = { type: 'Feature'; geometry: { type: 'LineString'; coordinates: [number, number][] } | { type: 'Point'; coordinates: [number, number] }; properties: Record<string, string | number> };

/** UI-024: map features for the overlays: one line per proposal line, following its bend points, and its stations. */
export function overlayFeatures(overlays: Overlay[]): { type: 'FeatureCollection'; features: Feature[] } {
  const features: Feature[] = [];
  overlays.forEach((o, oi) => o.lines.forEach((l) => {
    const name = `${o.name}: ${l.name}`;
    features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: linePath(l.st) as [number, number][] }, properties: { oi, name, color: o.color } });
    l.st.forEach((s) => features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { oi, name: `${o.name}: ${s.name}`, color: o.color } }));
  }));
  return { type: 'FeatureCollection', features };
}
