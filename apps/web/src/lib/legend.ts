// UI-015: the grouped map legend. DOM-free so tests can import it; the swatch is a CSS background.
import { MODES } from '@rds/engine';
import { railColors } from './colors.ts';

export interface LegendItem { label: string; swatch: string }
export interface LegendGroup { title: string; items: LegendItem[] }
const solid = (c: string) => `linear-gradient(${c},${c})`;
const dashed = (c: string, on: number, off: number, gap = 'transparent') => `repeating-linear-gradient(90deg,${c} 0 ${on}px,${gap} ${on}px ${on + off}px)`;
const MAX_SERVICE_ROWS = 12; // UI-015
/** UI-015: a route's short name ("W" from "W Union Station to Jefferson County Government Center-Golden"), else its full name. */
export const shortName = (name: string) => /^([A-Z0-9]{1,4}) /.exec(name)?.[1] ?? name;

/** UI-015: legend groups. `existing` is today's services drawn on the map (name and colour of each). */
export function legendGroups(o: { existing: { name: string; color?: string }[]; planned: boolean; dark: boolean; shown?: { name: string; color: string }[] }): LegendGroup[] {
  const C = railColors(o.dark), groups: LegendGroup[] = [];
  groups.push({ title: 'Your proposal', items: [
    { label: 'High speed', swatch: `linear-gradient(${MODES.hsr.col} 0 35%,#fff 35% 65%,${MODES.hsr.col} 65%)` }, // UI-018: centre stripe
    { label: 'Regional', swatch: solid(MODES.reg.col) },
    { label: 'Tram', swatch: `linear-gradient(transparent 0 30%,${MODES.tram.col} 30% 70%,transparent 70%)` },
    { label: 'Bus rapid transit', swatch: `linear-gradient(transparent 0 30%,${MODES.brt.col} 30% 70%,transparent 70%)` }, // SIM-037
    { label: 'In tunnel', swatch: dashed(MODES.reg.col + '88', 6, 4) },
  ] });
  if (o.existing.length) {
    const byColor = new Map<string, string[]>();
    for (const l of o.existing) { const c = (l.color || MODES.reg.col).toLowerCase(), n = shortName(l.name); if (!byColor.get(c)?.includes(n)) byColor.set(c, [...(byColor.get(c) ?? []), n]); }
    const label = (names: string[]) => (names.every((n) => n.length <= 4) ? `${names.join(', ')} ${names.length > 1 ? 'Lines' : 'Line'}` : names.join(', '));
    const rows = [...byColor].map(([c, names]) => ({ label: label(names), swatch: solid(c) }));
    const items = rows.slice(0, MAX_SERVICE_ROWS);
    if (rows.length > MAX_SERVICE_ROWS) items.push({ label: `and ${rows.length - MAX_SERVICE_ROWS} more`, swatch: 'none' });
    groups.push({ title: "Today's services", items });
  }
  // SVC-014, SVC-016: only lines under construction; planned lines are not drawn (decision 0056).
  if (o.planned) groups.push({ title: 'Under construction', items: [
    { label: 'Project (in its mode colour)', swatch: dashed(C.other, 6, 3) },
    { label: 'Railway (OpenStreetMap)', swatch: dashed(C.construction, 6, 3) },
  ] });
  groups.push({ title: 'Railway map (OpenStreetMap)', items: [
    { label: 'Mainline', swatch: solid(C.main) },
    { label: 'Branch', swatch: solid(C.branch) },
    { label: 'Light rail', swatch: solid(C.light_rail) },
    { label: 'Tram', swatch: solid(C.tram) },
    { label: 'Subway', swatch: solid(C.subway) },
    { label: 'Disused', swatch: dashed(C.disused, 6, 3) },
    { label: 'Abandoned (zoom in)', swatch: dashed(C.abandoned, 2, 4) },
    { label: 'Heritage', swatch: dashed(C.heritage, 3, 2) },
  ] });
  // UI-024: other proposals shown for comparison, each in its list colour.
  if (o.shown?.length) groups.splice(1, 0, { title: 'Other proposals shown', items: o.shown.map((x) => ({ label: x.name, swatch: solid(x.color) })) });
  return groups;
}
