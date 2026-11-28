// Today's rail services and curated projects (spec 006), loaded from services-<region>.json.
import type { Line, ModeId, NetworkResult, Station } from '@rds/engine';

/** SVC-005: an existing-service line, with its agency and source feed. */
export interface ServiceLine extends Line { agency: string; feed: string; trips: number }
export interface ServiceFeed { id: string; name: string; label: string; terms: string; url: string; day: string | null; downloaded: string; lines: number }
export type ProjectStatus = 'construction' | 'funded' | 'proposed';
/** SVC-015: a curated project. */
export interface Project { name: string; status: ProjectStatus; mode: ModeId; hw: number; hours: number; placeholder?: boolean; opens?: string; note?: string; source: string; st: Station[] }
export interface ServicesFile { region: string; built: string; feeds: ServiceFeed[]; lines: ServiceLine[]; projects: Project[] }

export const EMPTY_SERVICES: ServicesFile = { region: '', built: '', feeds: [], lines: [], projects: [] };

export const STATUS_LABEL: Record<ProjectStatus, string> = { construction: 'Under construction', funded: 'Funded, in development', proposed: 'Proposed' };

/** SVC-006: the file is optional; anything malformed is treated as no services. */
export function readServices(x: unknown): ServicesFile {
  const f = x as Partial<ServicesFile> | null;
  if (!f || !Array.isArray(f.lines)) return EMPTY_SERVICES;
  return { region: String(f.region ?? ''), built: String(f.built ?? ''), feeds: Array.isArray(f.feeds) ? f.feeds : [], lines: f.lines.filter((l) => l && Array.isArray(l.st) && l.st.length > 1 && l.base), projects: Array.isArray(f.projects) ? f.projects : [] };
}

/** SVC-016: a project copied into the proposal as an ordinary, fully costed line (no `base`). */
export function projectLine(p: Project, color: string): Line {
  return { name: p.name.slice(0, 60), mode: p.mode, hw: p.hw, hours: p.hours, color, st: p.st.map((s) => ({ ...s })) };
}

export interface Change { total: number; capex: number; opex: number; revY: number; recovery: number; co2: number; perTrip: number }

/** SVC-009: what the proposal changes: the full network minus today's services alone. */
export function change(full: NetworkResult, base: NetworkResult | null): Change {
  if (!base) return { total: full.total, capex: full.capex, opex: full.opex, revY: full.revY, recovery: full.recovery, co2: full.co2, perTrip: full.perTrip };
  const total = full.total - base.total, capex = full.capex - base.capex, opex = full.opex - base.opex, revY = full.revY - base.revY;
  const perTrip = ((capex + 30 * (opex - revY)) / (Math.max(total, 1) * 340 * 30)) * 1e6; // SIM-015 on the change
  return { total, capex, opex, revY, recovery: opex > 0 ? revY / opex : 0, co2: full.co2 - base.co2, perTrip };
}
