// UI-002 and UI-003: what the next click would build, and the mode limits it breaks. DOM-free so tests can import it.
import { MODES, analyzeLine, km, seg, type Line, type ModeId, type Region, type Segment, type Station } from '@rds/engine';

/** UI-003: minimum distance between neighbouring stations, km. Placeholders, not cited design standards. */
export const MIN_SPACING_KM: Record<ModeId, number> = { hsr: 15, reg: 2, tram: 0.3, brt: 0.3, bus: 2, cable: 0.3 };

/** UI-001: the map tools and their keys. */
export type Tool = 'select' | ModeId | 'station' | 'bend' | 'remove';
export const TOOLS: { id: Tool; label: string; key: string }[] = [
  { id: 'select', label: 'Select', key: 'V' },
  { id: 'hsr', label: 'High speed line', key: '1' },
  { id: 'reg', label: 'Regional line', key: '2' },
  { id: 'tram', label: 'Tram line', key: '3' },
  { id: 'brt', label: 'Bus rapid transit line', key: '4' }, // SIM-037
  { id: 'cable', label: 'Funicular and cable car line', key: '5' }, // UI-028, SIM-043
  { id: 'station', label: 'Add station', key: 'S' },
  { id: 'bend', label: 'Bend point', key: 'B' },
  { id: 'remove', label: 'Remove', key: 'Delete' },
];
/** UI-001: the tool a key selects, or null. Keys typed into a text field never reach this. */
export function toolForKey(key: string): Tool | null {
  if (key === 'Delete') return 'remove';
  const t = TOOLS.find((x) => x.key.toLowerCase() === key.toLowerCase());
  return t ? t.id : null;
}

const pct = (g: number) => (g * 100).toFixed(1) + '%';
const kmText = (d: number) => (d < 1 ? Math.round(d * 1000) + ' m' : d.toFixed(1) + ' km');

/** UI-003: plain-words warnings for a segment from a to b, each naming the value and the limit. */
export function segmentWarnings(s: Segment, a: Station, b: Station, mode: ModeId): string[] {
  const M = MODES[mode], n = M.n.toLowerCase(), out: string[] = [];
  const gap = km(a, b), min = MIN_SPACING_KM[mode];
  if (gap < min) out.push(`Stations ${kmText(gap)} apart, ${n} minimum ${kmText(min)}`);
  if (s.runs) { // SIM-022: the fitted track never exceeds the limit, so name what keeping to it costs
    const parts = [s.tunnel > 0.05 && `${s.tunnel.toFixed(1)} km of tunnel`, (s.viaduct ?? 0) > 0.05 && `${s.viaduct!.toFixed(1)} km of viaduct`].filter(Boolean);
    if (parts.length) out.push(`Ground too steep for the ${n} limit of ${pct(M.grade)}: needs ${parts.join(' and ')}`);
  } else if (s.grade > M.grade) out.push(`Grade ${pct(s.grade)}, ${n} limit ${pct(M.grade)}${s.tunnel > 0.05 ? `: needs ${s.tunnel.toFixed(1)} km of tunnel` : ''}`);
  return out;
}

export interface Preview { seg: Segment; total: number; warnings: string[] }

/** UI-002: the segment from the line's last station to the cursor, and the line's capital cost if it were added. */
export function previewSegment(line: Line, cursor: Station, region: Region): Preview | null {
  const last = line.st.at(-1);
  if (!last) return null;
  const s = seg(last, cursor, line.mode, region);
  const total = analyzeLine({ ...line, st: [...line.st, cursor] }, region).capex;
  return { seg: s, total, warnings: segmentWarnings(s, last, cursor, line.mode) };
}

/** UI-003: the warnings of every committed segment of a line, for the line detail. */
export function lineWarnings(line: Line, segs: Segment[]): { from: string; to: string; text: string }[] {
  return segs.flatMap((s, i) => segmentWarnings(s, line.st[i], line.st[i + 1], line.mode).map((text) => ({ from: line.st[i].name, to: line.st[i + 1].name, text })));
}

export interface WarningSummary { steep: number; tunnel: number; viaduct: number; text: string | null; spacing: { from: string; to: string; text: string }[] }
/** UI-021: a line's grade warnings as one sentence, with spacing warnings kept one by one. */
export function warningSummary(line: Line, segs: Segment[]): WarningSummary {
  const M = MODES[line.mode], n = M.n.toLowerCase();
  let steep = 0, tunnel = 0, viaduct = 0;
  const spacing: WarningSummary['spacing'] = [];
  segs.forEach((s, i) => {
    const a = line.st[i], b = line.st[i + 1];
    for (const w of segmentWarnings(s, a, b, line.mode)) {
      if (w.startsWith('Stations ')) spacing.push({ from: a.name, to: b.name, text: w });
      else { steep++; tunnel += s.tunnel; viaduct += s.viaduct ?? 0; }
    }
  });
  const parts = [tunnel > 0.05 && `${tunnel.toFixed(1)} km of tunnel`, viaduct > 0.05 && `${viaduct.toFixed(1)} km of viaduct`].filter(Boolean);
  const text = steep ? `${steep} ${steep === 1 ? 'segment' : 'segments'} too steep for the ${n} limit of ${pct(M.grade)}${parts.length ? `: needs ${parts.join(' and ')}` : ''}` : null;
  return { steep, tunnel, viaduct, text, spacing };
}
