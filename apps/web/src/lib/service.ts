// UI-007: the service window's time-distance diagram and stopping pattern. DOM-free so tests can import it.
import { passes, type Line, type Segment } from '@rds/engine';

export interface Diagram {
  stations: { name: string; km: number; stop: boolean }[];
  total: number;
  /** One trace per train: [minute, km] points, minutes 0..span, both directions. */
  traces: { up: boolean; pts: [number, number][] }[];
}

/** UI-007: trains leave each end every `hw` minutes; each runs its segment times (SIM-007, SIM-033) end to end. */
export function timeDistance(line: Line, segs: Segment[], span = 60): Diagram {
  const kms = [0];
  for (const s of segs) kms.push(kms[kms.length - 1] + s.len);
  const times = [0];
  for (const s of segs) times.push(times[times.length - 1] + s.time);
  const total = kms[kms.length - 1], run = times[times.length - 1], hw = line.hw;
  const traces: Diagram['traces'] = [];
  if (segs.length && hw > 0) {
    // Steady state: include trains that left before minute 0 and are still running.
    for (let t0 = -Math.ceil(run / hw) * hw; t0 < span; t0 += hw) {
      traces.push({ up: false, pts: times.map((t, i) => [t0 + t, kms[i]] as [number, number]) });
      const n = kms.length - 1; // up trains run the segments in reverse order
      traces.push({ up: true, pts: times.map((_, i) => [t0 + run - times[n - i], kms[n - i]] as [number, number]) });
    }
  }
  return { stations: line.st.map((s, i) => ({ name: s.name, km: kms[i] ?? 0, stop: !passes(line, i) })), total, traces };
}

/** UI-007, SIM-033: trains stop at station i, or pass it. The ends are always stops. */
export function setStop(line: Line, i: number, stop: boolean): Line {
  if (i <= 0 || i >= line.st.length - 1) return line;
  return { ...line, st: line.st.map((s, j) => { if (j !== i) return s; const o = { ...s }; if (stop) delete o.pass; else o.pass = true; return o; }) };
}
