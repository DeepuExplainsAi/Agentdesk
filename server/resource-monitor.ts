// Spec file 01, section 8.9: live resource monitor. Real sources (process RSS, event-loop delay in 20 ms buckets,
// queue counts, data-folder disk usage) feed the resource sampler, which writes to the rotating sample log.
import { statfsSync } from 'node:fs';
import { RotatingSampleLog } from './rotating-sample-log';
import { LoopLatencyHistogram, LOOP_BUCKET_MS } from './loop-latency';
import { startResourceSampler, RESOURCE_SAMPLE_MS, RESOURCE_SUMMARY_MS } from './resource-sampler';

export function readLiveSources(dataDir: string, queues: () => Record<string, number>) {
  return {
    rssBytes: () => process.memoryUsage().rss,
    loop: () => loopHistogram.snapshot(),
    queues,
    diskUsedPct: () => {
      const s = statfsSync(dataDir);
      return s.blocks > 0 ? ((s.blocks - s.bfree) / s.blocks) * 100 : 0;
    },
  };
}

// One process-wide histogram; the loop timer below records into it.
const loopHistogram = new LoopLatencyHistogram();

export type LiveMonitorOptions = {
  dataDir: string;
  logPath: string;
  queues: () => Record<string, number>;
  sampleMs?: number;
  summaryMs?: number;
};

/** Starts the live monitor. Returns the stop function. Timers are unref'd so they never keep the process alive. */
export function startLiveMonitor(options: LiveMonitorOptions): () => void {
  const log = new RotatingSampleLog(options.logPath);
  let expected = performance.now() + LOOP_BUCKET_MS;
  const probe = setInterval(() => {
    const now = performance.now();
    loopHistogram.record(now - expected + LOOP_BUCKET_MS);
    expected = now + LOOP_BUCKET_MS;
  }, LOOP_BUCKET_MS);
  probe.unref();
  const stopSampler = startResourceSampler({
    log: { append: (line) => log.append(line) },
    sources: readLiveSources(options.dataDir, options.queues),
    now: () => Date.now(),
    sampleMs: options.sampleMs ?? RESOURCE_SAMPLE_MS,
    summaryMs: options.summaryMs ?? RESOURCE_SUMMARY_MS,
    setInterval: (fn, ms) => {
      const t = setInterval(fn, ms);
      t.unref();
      return t;
    },
    clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>),
  });
  return () => {
    clearInterval(probe);
    stopSampler();
  };
}

