// Today's rail services and curated projects (spec 006), loaded from services-<region>.json.
import type { Line, ModeId, NetworkResult, Proposal, Station } from '@rds/engine';

/** SVC-005: an existing-service line, with its agency and source feed. */
export interface ServiceLine extends Line { agency: string; feed: string; trips: number }
export interface ServiceFeed { id: string; name: string; label: string; terms: string; url: string; day: string | null; downloaded: string; lines: number }
export type ProjectStatus = 'existing' | 'construction' | 'funded' | 'proposed';
/** SVC-015: a curated project. */
export interface Project { name: string; status: ProjectStatus; mode: ModeId; hw: number; hours: number; placeholder?: boolean; opens?: string; note?: string; source: string; st: Station[] }
export interface ServicesFile { region: string; built: string; feeds: ServiceFeed[]; lines: ServiceLine[]; projects: Project[] }

export const EMPTY_SERVICES: ServicesFile = { region: '', built: '', feeds: [], lines: [], projects: [] };

export const STATUS_LABEL: Record<ProjectStatus, string> = { existing: 'Running today (hand-entered)', construction: 'Under construction', funded: 'Funded, in development', proposed: 'Proposed' };

/** Where readServices looks up station and place ids (SVC-017): the region file of the same release. */
export interface ServiceLookup { stations: { id?: string; name: string; lon: number; lat: number }[]; places: { id: string; n: string; lon: number; lat: number }[] }

type Ref = Partial<Station> & { id?: string };
const located = (s: Ref): s is Station => typeof s.name === 'string' && Number.isFinite(s.lon) && Number.isFinite(s.lat);

/**
 * SVC-006: the file is optional; anything malformed is treated as no services.
 * SVC-017: a station or stop given by id alone takes its name and position from the region file. A line with a station
 * that can't be found is left out, since its segment times would no longer line up; a project just loses that stop (SVC-015).
 * Older files that still carry names and positions are read as they are.
 */
export function readServices(x: unknown, region: ServiceLookup): ServicesFile {
  const f = x as Partial<ServicesFile> | null;
  if (!f || !Array.isArray(f.lines)) return EMPTY_SERVICES;
  const stations = new Map(region.stations.filter((s) => s.id).map((s) => [s.id!, { id: s.id, name: s.name, lon: s.lon, lat: s.lat }]));
  const places = new Map(region.places.map((p) => [p.id, { id: p.id, name: p.n, lon: p.lon, lat: p.lat }]));
  const join = (s: Ref, from: Map<string, Station>): Station | null => (located(s) ? s : (s && s.id && from.get(s.id)) || null);
  const lines = f.lines.filter((l) => l && Array.isArray(l.st) && l.st.length > 1 && l.base).flatMap((l) => {
    const st = (l.st as Ref[]).map((s) => join(s, stations));
    return st.every(Boolean) ? [{ ...l, st: st as Station[] }] : [];
  });
  const projects = (Array.isArray(f.projects) ? f.projects : []).flatMap((p) => {
    const st = (Array.isArray(p.st) ? (p.st as Ref[]) : []).map((s) => join(s, places)).filter((s): s is Station => !!s);
    return st.length > 1 ? [{ ...p, st }] : [];
  });
  return { region: String(f.region ?? ''), built: String(f.built ?? ''), feeds: Array.isArray(f.feeds) ? f.feeds : [], lines, projects };
}

/** WLD-017: the station names and positions of the Earth's services, from OpenStreetMap (ODbL), by id. */
export interface WorldStations { stations: Record<string, [name: string, lon: number, lat: number]> }

/** WLD-017: the Earth's services, with stations joined from stations.json; either file missing gives no services (SVC-006). */
export function readWorldServices(services: unknown, stations: unknown): ServicesFile {
  const st = (stations as Partial<WorldStations> | null)?.stations;
  if (!st) return EMPTY_SERVICES;
  return readServices(services, { stations: Object.entries(st).map(([id, [name, lon, lat]]) => ({ id, name, lon, lat })), places: [] });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** SVC-007: the map's attribution for today's services: each agency's label, linked to its terms, and that it is unofficial. */
export function servicesAttribution(feeds: ServiceFeed[]): string {
  if (!feeds.length) return '';
  const one = (f: ServiceFeed) => (/^https:\/\//.test(f.terms) ? `<a href="${esc(f.terms)}" target="_blank" rel="noopener">${esc(f.label)}</a>` : esc(f.label));
  return `Today's services: ${feeds.map(one).join('; ')}. Unofficial, not endorsed by ${esc(feeds.map((f) => f.name).join(' or '))}`;
}

/** SVC-016: a project copied into the proposal as an ordinary, fully costed line (no `base`). */
export function projectLine(p: Project, color: string): Line {
  return { name: p.name.slice(0, 60), mode: p.mode, hw: p.hw, hours: p.hours, color, st: p.st.map((s) => ({ ...s })) };
}

/** SHR-005: projects not yet being built are still proposals, so they can be opened as one (decision 0042). */
export const isProposed = (p: Project): boolean => p.status !== 'construction' && p.status !== 'existing'; // SVC-021

/** SHR-005: a curated project as a new proposal of its own, scored as new service (decision 0042). */
export function projectProposal(p: Project, color: string): Proposal {
  const line = projectLine(p, color);
  const text = [`${STATUS_LABEL[p.status]}${p.opens ? `, expected ${p.opens}` : ''}.`, p.note ? `${p.note}.` : '', p.placeholder ? 'Headway and hours are placeholders where the source does not state them.' : '', p.source ? `Source: ${p.source}` : '']
    .filter(Boolean).join(' ').slice(0, 1000);
  return { name: p.name.slice(0, 80), author: 'Real-world project', lines: [line], comments: [{ who: 'Railway Development Simulator', at: line.name, text }] };
}

/** SVC-018, SVC-021: the baseline is today's services plus hand-entered existing lines and projects under construction, which run at their stated headway and hours, priced as existing (SVC-008). */
export function baselineLines(f: ServicesFile): Line[] {
  const built = f.projects.filter((p) => (p.status === 'construction' || p.status === 'existing') && p.st.length > 1)
    .map((p): Line => ({ name: p.name, mode: p.mode, hw: p.hw, hours: p.hours, st: p.st.map((s) => ({ ...s })), base: { hw: p.hw, hours: p.hours } }));
  return [...f.lines, ...built];
}

export interface Change { total: number; capex: number; opex: number; revY: number; recovery: number; co2: number; perTrip: number }

/** SVC-009: what the proposal changes: the full network minus today's services alone. */
export function change(full: NetworkResult, base: NetworkResult | null): Change {
  if (!base) return { total: full.total, capex: full.capex, opex: full.opex, revY: full.revY, recovery: full.recovery, co2: full.co2, perTrip: full.perTrip };
  const total = full.total - base.total, capex = full.capex - base.capex, opex = full.opex - base.opex, revY = full.revY - base.revY;
  const perTrip = ((capex + 30 * (opex - revY)) / (Math.max(total, 1) * 340 * 30)) * 1e6; // SIM-015 on the change
  return { total, capex, opex, revY, recovery: opex > 0 ? revY / opex : 0, co2: full.co2 - base.co2, perTrip };
}
