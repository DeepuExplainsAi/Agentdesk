// Spec file 01, section 8.9 row 2 (AUD-01-055): starts the counting checkpoint loop from the store.
// Real top-level commits feed the transaction count. The pass is injected, so the server passes checkpointWal.
import { createCheckpointLoop } from './wal-checkpoint-loop';
import { walFrameCount } from './wal-frame-probe';

export interface CheckpointWiringOptions<T> {
  runPass: () => Promise<T>;
  now?: () => number;
  /** Timer period for trigger checks. 0 means no timer; tests call tickNow directly. */
  tickMs?: number;
  /** The WAL file. When set, the trigger reads its frame and page counts from the file (AUD-01-055-F). */
  walPath?: string;
}

export function startCheckpointLoop<T>(
  store: { onCommit(listener: () => void): () => void },
  options: CheckpointWiringOptions<T>,
) {
  const walFrames = options.walPath ? () => walFrameCount(options.walPath!) : undefined;
  const loop = createCheckpointLoop<T>({
    now: options.now ?? Date.now,
    runPass: options.runPass,
    frames: walFrames,
    pages: walFrames,
  });
  const offCommit = store.onCommit(() => loop.noteTransaction());
  let stopping = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  const tickNow = () => loop.tick();
  if (options.tickMs && options.tickMs > 0) {
    timer = setInterval(() => {
      if (stopping) return;
      // A failed pass does not stop the loop; the next trigger check tries again.
      tickNow().catch(() => undefined);
    }, options.tickMs);
  }
  return {
    tickNow,
    /** Stops triggers and closes the shared state. Resolves once a running pass has ended or the wait has elapsed. */
    async stop(): Promise<void> {
      stopping = true;
      if (timer) clearInterval(timer);
      offCommit();
      await loop.stop();
    },
  };
}
