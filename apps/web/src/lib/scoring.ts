// WEB-031: scoring the baseline and the proposal away from the page. DOM-free, so the tests can drive it directly;
// src/scoreWorker.ts wires it to a Web Worker.
import { network, type ElevationGrid, type Line, type NetworkOptions, type NetworkResult } from '@rds/engine';
import { toRegion, type LoadedRegion, type RegionFile } from './region.ts';

/** The region as it crosses into the worker: everything but the terrain function, which the worker rebuilds from the ranges. */
export type RegionMessage = Omit<LoadedRegion, 'terrain' | 'elevation'> & { elevation?: ElevationGrid };
export type ScoreRequest =
  | { kind: 'region'; region: RegionMessage }
  | { kind: 'score'; id: number; baseVersion: number; base?: Line[]; live: Line[]; opt: NetworkOptions };
export type ScoreReply =
  | { id: number; B: NetworkResult; R: NetworkResult; off: number; n: number }
  | { id: number; error: string };

/** The region without its terrain function, ready to post to the worker. */
// WLD-005: a terrain sampler holds functions, which cannot be posted; the world page draws today's services but does not score them (WLD-017), so it never uses the worker (WEB-031).
export const regionMessage = (r: LoadedRegion): RegionMessage => {
  const { terrain: _t, elevation, ...rest } = r;
  return { ...rest, elevation: elevation && !('at' in elevation) ? elevation : undefined };
};

/** WEB-031: the worker's state. Messages are taken in as they arrive; `run` scores only the newest request. */
export function scoreQueue(score: typeof network = network) {
  let region: LoadedRegion | null = null, base: Line[] = [], version = -1, B: NetworkResult | null = null;
  let pending: Extract<ScoreRequest, { kind: 'score' }> | null = null;
  return {
    receive(m: ScoreRequest) {
      if (m.kind === 'region') { region = { ...toRegion(m.region as RegionFile), elevation: m.region.elevation }; B = null; return; }
      // The baseline comes only when it or the options change, so it is kept even when its request is skipped
      if (m.base) { base = m.base; version = m.baseVersion; B = null; }
      pending = m;
    },
    /** Scores the newest request, if any, and forgets the older ones. */
    run(): ScoreReply | null {
      const m = pending;
      pending = null;
      if (!m || !region) return null;
      try {
        if (m.baseVersion !== version) throw new Error(`baseline ${m.baseVersion} was never sent`);
        B ??= score(base, m.opt, region);
        const R = m.live.length ? score([...base, ...m.live], m.opt, region) : B;
        return { id: m.id, B, R, off: base.length, n: m.live.length };
      } catch (e) {
        return { id: m.id, error: (e as Error).message };
      }
    },
  };
}
