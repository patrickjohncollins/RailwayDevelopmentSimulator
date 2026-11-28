// MAP-009 and WEB-011: challenge scenarios with budgets and goals.
import { km, type Line, type Region } from '@rds/engine';
import { placeByName } from './region.ts';

export type Goal = { link: [string, string] } | { riders: number } | { mode: 'tram' };
export interface Scenario { id: string; name: string; budget: number; goals: Goal[] }

export const SCENARIOS: Scenario[] = [
  { id: 'sandbox', name: 'Sandbox: $40B, no rules', budget: 40000, goals: [] },
  { id: 'i70', name: 'I-70 Mountain challenge: $8B', budget: 8000, goals: [{ link: ['Denver', 'Breckenridge'] }, { link: ['Denver', 'Vail'] }, { link: ['Denver', 'Winter Park'] }, { riders: 10000 }] },
  { id: 'front', name: 'Front Range spine: $6B', budget: 6000, goals: [{ link: ['Fort Collins', 'Denver'] }, { link: ['Denver', 'Colorado Springs'] }, { link: ['Colorado Springs', 'Pueblo'] }, { riders: 30000 }] },
  { id: 'tram', name: 'Urban trams: $1.5B', budget: 1500, goals: [{ mode: 'tram' }, { riders: 20000 }] },
];

const key = (s: { lon: number; lat: number; id?: string }) => s.id || `${s.lon.toFixed(3)},${s.lat.toFixed(3)}`;

/** WEB-011: two towns are connected when one connected part of the network has a station within 3 km of each. */
export function townsConnected(lines: Line[], region: Region, a: string, b: string): boolean {
  const pa = placeByName(region, a), pb = placeByName(region, b);
  if (!pa || !pb) return false;
  const parent = new Map<string, string>();
  const find = (x: string): string => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; parent.set(x, r); return r; };
  const all = lines.filter((l) => l.st.length > 1).flatMap((l) => l.st);
  for (const s of all) if (!parent.has(key(s))) parent.set(key(s), key(s));
  for (const l of lines) for (let i = 1; i < l.st.length; i++) parent.set(find(key(l.st[i - 1])), find(key(l.st[i])));
  const near = (p: { lon: number; lat: number }) => new Set(all.filter((s) => km(s, p) <= 3).map((s) => find(key(s))));
  const na = near(pa);
  for (const r of near(pb)) if (na.has(r)) return true;
  return false;
}
