// Sample proposals (SHR-005), written by place name so they work with any build of the region data.
import type { Line, ModeId, Proposal, Region, Station } from '@rds/engine';
import { placeByName } from './region.ts';

type StopSpec = string | [string, number, number];
interface SampleLine { name: string; mode: ModeId; hw: number; hours?: number; stops: StopSpec[] }
interface Sample { name: string; scen: string; lines: SampleLine[]; comments?: Proposal['comments'] }

const SAMPLES: Sample[] = [
  {
    name: 'I-70 Mountain Rail', scen: 'i70',
    lines: [
      { name: 'Denver to Breckenridge', mode: 'reg', hw: 60, stops: ['Denver', 'Golden', 'Idaho Springs', 'Georgetown', 'Silverthorne', 'Frisco', 'Breckenridge'] },
      { name: 'Summit to Vail Valley', mode: 'reg', hw: 60, stops: ['Frisco', 'Copper Mountain', 'Vail', 'Avon'] },
      { name: 'Summit County tram', mode: 'tram', hw: 15, stops: ['Breckenridge', 'Frisco', 'Silverthorne', 'Keystone'] },
    ],
    comments: [{ who: 'Sample', at: 'Denver to Breckenridge', text: 'Georgetown to Silverthorne crosses the Continental Divide. How long a tunnel is realistic?' }],
  },
  {
    name: 'Front Range high speed', scen: 'front',
    lines: [
      { name: 'Front Range HSR', mode: 'hsr', hw: 30, stops: ['Fort Collins', 'Longmont', 'Boulder', 'Denver', 'Castle Rock', 'Colorado Springs', 'Pueblo'] },
      { name: 'Greeley commuter', mode: 'reg', hw: 60, stops: ['Greeley', 'Denver'] },
    ],
  },
  {
    name: 'Colfax tram', scen: 'tram',
    lines: [{
      name: 'Colfax Avenue tram', mode: 'tram', hw: 8, hours: 20,
      stops: [['Colfax and Wadsworth', -105.081, 39.740], ['Colfax and Sheridan', -105.053, 39.740], 'Denver', ['Capitol Hill', -104.958, 39.740], ['Colorado Boulevard', -104.941, 39.740], ['Colfax and Yosemite', -104.884, 39.740], 'Aurora'],
    }],
  },
];

export const SAMPLE_NAMES = SAMPLES.map((s) => s.name);

export function sampleProposal(i: number, region: Region): Proposal {
  const s = SAMPLES[i];
  const stop = (x: StopSpec): Station | null => {
    if (Array.isArray(x)) return { name: x[0], lon: x[1], lat: x[2] };
    const p = placeByName(region, x);
    return p ? { id: p.id, name: p.n, lon: p.lon, lat: p.lat } : null;
  };
  const lines: Line[] = s.lines.map((l) => ({ name: l.name, mode: l.mode, hw: l.hw, hours: l.hours ?? 18, st: l.stops.map(stop).filter((x): x is Station => !!x) }));
  return { name: s.name, author: 'Sample', scen: s.scen, lines, comments: s.comments ?? [] };
}
