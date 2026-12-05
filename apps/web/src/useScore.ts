// WEB-031: the scorecard with today's services, worked out in a Web Worker so the map stays usable meanwhile.
import { useEffect, useMemo, useRef, useState } from 'react';
import { network, type Line, type NetworkResult } from '@rds/engine';
import type { LoadedRegion } from './lib/region.ts';
import { regionMessage, type ScoreReply, type ScoreRequest } from './lib/scoring.ts';

export interface Score {
  /** Today's services alone, or null when there are none or they are not scored yet. */
  B: NetworkResult | null;
  /** The network with the proposal. Its proposal lines start at `off`, and it covers the first `n` of them. */
  R: NetworkResult;
  off: number;
  n: number;
  /** A newer scorecard is being worked out; `baseline` says it is the first one with today's services. */
  updating: false | 'baseline' | 'proposal';
}

type Shown = Extract<ScoreReply, { B: NetworkResult }>;

export function useScore(baseline: Line[], live: Line[], ski: boolean, seasons: boolean, region: LoadedRegion): Score {
  const bg = baseline.length > 0;
  // Without today's services the scorecard takes milliseconds (WEB-013), so it stays on the page.
  const local = useMemo(() => (bg ? null : network(live, { ski, seasons }, region)), [bg, live, ski, seasons, region]);
  const worker = useRef<Worker | null>(null);
  const sent = useRef({ id: 0, version: 0, region: null as LoadedRegion | null, base: null as Line[] | null, ski, seasons });
  const [shown, setShown] = useState<Shown | null>(null);
  const [lastId, setLastId] = useState(0);
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    if (!bg) return;
    if (!worker.current) {
      const w = new Worker(new URL('./scoreWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<ScoreReply>) => {
        const r = e.data;
        if ('error' in r) { console.error('Scoring failed:', r.error); return; }
        setShown((s) => (s && s.id > r.id ? s : r)); // an older result never replaces a newer one
      };
      worker.current = w;
    }
    const w = worker.current, s = sent.current, post = (m: ScoreRequest) => w.postMessage(m);
    if (s.region !== region) { post({ kind: 'region', region: regionMessage(region) }); s.region = region; s.base = null; }
    const newBase = s.base !== baseline || s.ski !== ski || s.seasons !== seasons;
    if (newBase) { s.version++; s.base = baseline; s.ski = ski; s.seasons = seasons; setShown(null); }
    s.id++;
    post({ kind: 'score', id: s.id, baseVersion: s.version, base: newBase ? baseline : undefined, live, opt: { ski, seasons } });
    setLastId(s.id);
  }, [bg, baseline, live, ski, seasons, region]);
  // Before the first result with today's services, show the proposal on its own, which is quick to score.
  const alone = useMemo(() => (bg && !shown ? network(live, { ski, seasons }, region) : null), [bg, shown, live, ski, seasons, region]);
  if (local) return { B: null, R: local, off: 0, n: live.length, updating: false };
  if (!shown) return { B: null, R: alone!, off: 0, n: live.length, updating: 'baseline' };
  return { B: shown.B, R: shown.R, off: shown.off, n: shown.n, updating: shown.id < lastId ? 'proposal' : false };
}
