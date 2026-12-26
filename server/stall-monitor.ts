// Spec file 01, row 6 (AUD-01-004-D): main-thread stall capture worker. The main thread bumps an Int32 heartbeat in a
// SharedArrayBuffer every heartbeatMs. A worker thread polls it every pollMs, measures how long it has been unchanged,
// and posts each reading. The main side applies the capture policy (stall-capture-policy.ts) and calls onCapture.
// The inspector session and the rotating diagnostic log are not built here.
import { Worker } from 'node:worker_threads';
import {
  decideStallCapture,
  initialStallState,
  STALL_CAPTURE,
  type StallLimits,
} from './stall-capture-policy';

export type StallEpisode = { index: number; heartbeatAgeMs: number; rssBytes: number };
export type StallMonitor = { close: () => Promise<void> };

const WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads');
const tick = new Int32Array(workerData.buffer);
let last = Atomics.load(tick, 0);
let changedAt = Date.now();
setInterval(() => {
  const now = Date.now();
  const current = Atomics.load(tick, 0);
  if (current !== last) {
    last = current;
    changedAt = now;
  }
  parentPort.postMessage({ heartbeatAgeMs: now - changedAt, rssBytes: process.memoryUsage().rss, now });
}, workerData.pollMs);
`;

export async function startStallMonitor(options: {
  limits?: StallLimits;
  pollMs?: number;
  heartbeatMs?: number;
  onCapture: (episode: StallEpisode) => void;
}): Promise<StallMonitor> {
  const limits = options.limits ?? STALL_CAPTURE;
  const pollMs = options.pollMs ?? STALL_CAPTURE.pollMs;
  const buffer = new SharedArrayBuffer(4);
  const tick = new Int32Array(buffer);
  const beat = setInterval(() => Atomics.add(tick, 0, 1), options.heartbeatMs ?? pollMs);
  beat.unref();
  const worker = new Worker(WORKER_SOURCE, { eval: true, workerData: { buffer, pollMs } });
  let state = initialStallState();
  worker.on('message', (reading: { heartbeatAgeMs: number; rssBytes: number; now: number }) => {
    const decision = decideStallCapture(state, reading, limits);
    state = decision.state;
    if (decision.capture)
      options.onCapture({
        index: state.episodes,
        heartbeatAgeMs: reading.heartbeatAgeMs,
        rssBytes: reading.rssBytes,
      });
  });
  worker.on('error', () => undefined);
  return {
    close: async () => {
      clearInterval(beat);
      await worker.terminate();
    },
  };
}
