// Spec file 01, section 8.9: resource monitor. Samples every 60 s and writes a 15-minute summary. The sources,
// clock and scheduler are injected, so the sampler is testable without timers.
export const RESOURCE_SAMPLE_MS = 60000;
export const RESOURCE_SUMMARY_MS = 15 * 60000;

export type SampleSources = {
  rssBytes: () => number;
  loop: () => Record<string, number>;
  queues: () => Record<string, number>;
  diskUsedPct: () => number;
};

export type SampleLog = { append: (line: string) => void };

export type SamplerOptions = {
  log: SampleLog;
  sources: SampleSources;
  now: () => number;
  setInterval: (fn: () => void, ms: number) => unknown;
  clearInterval: (handle: unknown) => void;
  sampleMs?: number;
  summaryMs?: number;
};

/** Starts sampling. Returns the stop function; after stop no sample or summary is written. */
export function startResourceSampler(options: SamplerOptions): () => void {
  const { log, sources, now } = options;
  const summaryMs = options.summaryMs ?? RESOURCE_SUMMARY_MS;
  const started = now();
  let windowStart = started;
  let samples = 0;
  let maxRssBytes = 0;
  let maxDiskUsedPct = 0;

  const tick = () => {
    const at = now();
    const rssBytes = sources.rssBytes();
    const diskUsedPct = sources.diskUsedPct();
    log.append(
      JSON.stringify({
        kind: 'sample',
        at: at - started,
        rssBytes,
        loop: sources.loop(),
        queues: sources.queues(),
        diskUsedPct,
      }),
    );
    samples += 1;
    maxRssBytes = Math.max(maxRssBytes, rssBytes);
    maxDiskUsedPct = Math.max(maxDiskUsedPct, diskUsedPct);
    if (at - windowStart >= summaryMs) {
      log.append(
        JSON.stringify({
          kind: 'summary',
          from: windowStart - started,
          to: at - started,
          samples,
          maxRssBytes,
          maxDiskUsedPct,
        }),
      );
      windowStart = at;
      samples = 0;
      maxRssBytes = 0;
      maxDiskUsedPct = 0;
    }
  };

  const handle = options.setInterval(tick, options.sampleMs ?? RESOURCE_SAMPLE_MS);
  return () => options.clearInterval(handle);
}
