// Spec file 01 row 73 (AUD-01-025-A): limits for the offscreen tab video recorder. At most 2 concurrent recordings, 300 s
// each, a graceful stop at 90 MiB or 300 s, a hard cutoff at 100 MiB or when the combined footprint of active recordings
// reaches 200 MiB. Encoded chunks are written under a one-permit lock.
const MiB = 1024 * 1024;

export const RECORDING_LIMITS = {
  maxConcurrent: 2,
  maxSeconds: 300,
  gracefulStopBytes: 90 * MiB,
  hardCutoffBytes: 100 * MiB,
  combinedBytes: 200 * MiB,
};

export type RecordingVerdict = 'continue' | 'graceful-stop' | 'cutoff';

export class RecordingLimiter {
  private active = new Map<string, number>();

  start(id: string, _startedAtMs: number): void {
    if (this.active.has(id)) throw new Error('Recording already active');
    if (this.active.size >= RECORDING_LIMITS.maxConcurrent)
      throw new Error(`Recording limit reached: ${RECORDING_LIMITS.maxConcurrent} concurrent recordings`);
    this.active.set(id, 0);
  }

  report(id: string, sample: { bytes: number; elapsedMs: number }): RecordingVerdict {
    if (!this.active.has(id)) throw new Error('Recording is not active');
    this.active.set(id, sample.bytes);
    if (sample.bytes >= RECORDING_LIMITS.hardCutoffBytes) return 'cutoff';
    if (this.combinedBytes() >= RECORDING_LIMITS.combinedBytes) return 'cutoff';
    if (sample.bytes >= RECORDING_LIMITS.gracefulStopBytes) return 'graceful-stop';
    if (sample.elapsedMs >= RECORDING_LIMITS.maxSeconds * 1000) return 'graceful-stop';
    return 'continue';
  }

  finish(id: string): void {
    this.active.delete(id);
  }

  combinedBytes(): number {
    let total = 0;
    for (const bytes of this.active.values()) total += bytes;
    return total;
  }
}

/** A one-permit lock: callers run one at a time, in arrival order. */
export class OnePermitLock {
  private tail: Promise<void> = Promise.resolve();

  acquire(): Promise<() => void> {
    let release!: () => void;
    const next = new Promise<void>((resolve) => (release = resolve));
    const granted = this.tail.then(() => release);
    this.tail = next;
    return granted;
  }
}
