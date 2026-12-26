import { it, expect } from 'vitest';
import { startStallMonitor } from '../server/stall-monitor';

// Spec file 01, row 6 (main-thread stall capture worker): the main thread bumps an Int32 heartbeat every 250 ms in a
// SharedArrayBuffer. A worker thread reads it and applies the capture policy. A blocked main thread gets a capture.
const busyFor = (ms: number) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    /* block the main thread */
  }
};
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

it('captures once when the main thread is blocked past the stall threshold', async () => {
  const captures: number[] = [];
  const monitor = await startStallMonitor({
    limits: {
      stallMs: 300,
      stallRssBytes: 0,
      runawayRssBytes: Number.MAX_SAFE_INTEGER,
      cooldownMs: 600000,
      maxEpisodes: 3,
    },
    pollMs: 50,
    heartbeatMs: 50,
    onCapture: (episode) => captures.push(episode.index),
  });
  try {
    await sleep(200); // healthy: heartbeat keeps moving
    busyFor(700); // block the main thread past 300 ms
    await sleep(400);
    expect(captures).toEqual([1]);
  } finally {
    await monitor.close();
  }
});

it('does not capture while the main thread keeps its heartbeat', async () => {
  const captures: number[] = [];
  const monitor = await startStallMonitor({
    limits: {
      stallMs: 300,
      stallRssBytes: 0,
      runawayRssBytes: Number.MAX_SAFE_INTEGER,
      cooldownMs: 600000,
      maxEpisodes: 3,
    },
    pollMs: 50,
    heartbeatMs: 50,
    onCapture: (episode) => captures.push(episode.index),
  });
  try {
    await sleep(800);
    expect(captures).toEqual([]);
  } finally {
    await monitor.close();
  }
});
