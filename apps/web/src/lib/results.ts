// UI-016 and UI-017: today's network, the network with the proposal, and what changes. DOM-free so tests can import it.
import { MODES, skey, type Line, type NetworkResult, type Pair } from '@rds/engine';

export interface Before { today: number; withProposal: number; change: number }
/** UI-016: riders on today's network, with the proposal, and the change (SVC-009). Null without today's services. */
export function beforeAfter(R: NetworkResult, B: NetworkResult | null): Before | null {
  return B ? { today: B.total, withProposal: R.total, change: R.total - B.total } : null;
}

const pairKey = (p: Pair) => { const a = skey(p.a), b = skey(p.b); return a < b ? a + '|' + b : b + '|' + a; }; // SIM-009 keys, either direction

export interface TripChange { a: string; b: string; added: number; T: number; tRail: number; tCar: number }
/** UI-017: the station pairs whose daily trips the proposal increases most, busiest first. */
export function tripChanges(R: NetworkResult, B: NetworkResult | null, n = 6): TripChange[] {
  const before = new Map<string, number>();
  for (const p of B?.pairs ?? []) before.set(pairKey(p), (before.get(pairKey(p)) ?? 0) + p.T);
  const after = new Map<string, TripChange>();
  for (const p of R.pairs) {
    const k = pairKey(p), x = after.get(k);
    if (x) { x.T += p.T; continue; }
    after.set(k, { a: p.a.name, b: p.b.name, added: 0, T: p.T, tRail: p.tRail, tCar: p.tCar });
  }
  for (const [k, x] of after) x.added = x.T - (before.get(k) ?? 0);
  return [...after.values()].filter((x) => x.added >= 0.5).sort((a, b) => b.added - a.added).slice(0, n);
}

/** UI-017: the busiest pairs on the whole network. */
export const busiest = (R: NetworkResult, n = 6): Pair[] => [...R.pairs].sort((a, b) => b.T - a.T).slice(0, n);

export interface ChangeRow { kind: 'new'; text: string; li: number }
/** UI-016: one row per change the proposal makes. New lines today; SHR-015 adds changes to existing services. */
export function proposalChanges(lines: Line[]): ChangeRow[] {
  return lines.map((l, li) => ({ kind: 'new' as const, li, text: `${l.name}: new ${MODES[l.mode].n.toLowerCase()} line, ${l.st.length} ${l.st.length === 1 ? 'station' : 'stations'}` }));
}

/** SIM-015, UI-016: the grade thresholds in dollars of lifetime cost per trip, for the explanation in words. */
export const GRADE_BANDS: [string, string][] = [['A', 'under $8'], ['B', '$8 to $15'], ['C', '$15 to $30'], ['D', '$30 to $60'], ['F', '$60 or more']];
