// WEB-006: plain words for an OSM station's kind in its tooltip, instead of the raw `railway` tag.
const KINDS: Record<string, string> = {
  station: 'Railway station',
  halt: 'Halt (small station)',
  tram_stop: 'Tram stop',
};

export const stationKind = (railway: unknown): string => KINDS[String(railway)] ?? 'Station';
export const stationTitle = (name: unknown): string => (typeof name === 'string' && name.trim()) || 'Unnamed station';
