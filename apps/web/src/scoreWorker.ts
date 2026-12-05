// WEB-031: the scorecard's Web Worker. Requests that arrive while it is busy wait in the queue, and only the newest is scored.
import { scoreQueue, type ScoreRequest } from './lib/scoring.ts';

const q = scoreQueue();
let scheduled = false;
self.onmessage = (e: MessageEvent<ScoreRequest>) => {
  q.receive(e.data);
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => {
    scheduled = false;
    const reply = q.run();
    if (reply) (self as unknown as Worker).postMessage(reply);
  }, 0);
};
