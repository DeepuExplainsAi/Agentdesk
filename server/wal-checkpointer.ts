import { Worker } from 'node:worker_threads';

export type CheckpointOutcome = { busy: number; log: number; checkpointed: number };

/** One PASSIVE WAL checkpoint, run in a worker thread so the main process is not blocked. */
export function checkpointWal(path: string): Promise<CheckpointOutcome> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./wal-checkpoint-worker.mjs', import.meta.url), {
      workerData: { path },
    });
    let settled = false;
    worker.once('message', (message: any) => {
      settled = true;
      if (message?.ok) resolve({ busy: message.busy, log: message.log, checkpointed: message.checkpointed });
      else reject(new Error('WAL checkpoint failed'));
    });
    worker.once('error', () => {
      settled = true;
      reject(new Error('WAL checkpoint failed'));
    });
    worker.once('exit', () => {
      if (!settled) reject(new Error('WAL checkpoint failed'));
    });
  });
}

/**
 * Checkpoint every `intervalMs` until the returned stop function is called. A run in progress
 * finishes silently; no new run starts and no callback fires after stop. Failures are swallowed so one bad run does not stop the loop.
 */
export function startWalCheckpointer(
  path: string,
  intervalMs: number,
  onRun?: (outcome?: CheckpointOutcome) => void,
): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tick = () => {
    if (stopped) return;
    checkpointWal(path)
      .then((outcome) => {
        if (!stopped) onRun?.(outcome);
      })
      .catch(() => {
        if (!stopped) onRun?.(undefined);
      })
      .finally(() => {
        if (!stopped) timer = setTimeout(tick, intervalMs);
      });
  };
  timer = setTimeout(tick, intervalMs);
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}
