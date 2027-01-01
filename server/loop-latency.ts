// Spec file 01, section 8.9: event-loop latency histogram in 20 ms buckets, reset on each snapshot. Pure.
export const LOOP_BUCKET_MS = 20;

export class LoopLatencyHistogram {
  private counts = new Map<number, number>();

  record(delayMs: number) {
    if (!Number.isFinite(delayMs) || delayMs < 0) return;
    const bucket = Math.floor(delayMs / LOOP_BUCKET_MS) * LOOP_BUCKET_MS;
    this.counts.set(bucket, (this.counts.get(bucket) ?? 0) + 1);
  }

  /** Bucket start (ms, as a string key) to count. Clears the histogram. */
  snapshot(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [bucket, count] of [...this.counts.entries()].sort((a, b) => a[0] - b[0]))
      out[String(bucket)] = count;
    this.counts = new Map();
    return out;
  }
}
