import { Worker } from 'node:worker_threads';
import { startupProgress } from '../shared/startup-progress';

export type IntegrityOutcome = { ok: boolean; result: string };

/** Runs PRAGMA integrity_check on a database file in a background worker thread. */
export function checkDatabaseIntegrity(path: string): Promise<IntegrityOutcome> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./db-integrity-worker.mjs', import.meta.url), {
      workerData: { path },
    });
    let settled = false;
    worker.once('message', (message: IntegrityOutcome) => {
      settled = true;
      resolve({ ok: !!message.ok, result: String(message.result ?? '') });
    });
    worker.once('error', (error) => {
      settled = true;
      reject(error);
    });
    worker.once('exit', (code) => {
      if (!settled) reject(new Error('Integrity worker exited with code ' + code));
    });
  });
}

/** The same check, with the progress window shown only when it runs past the threshold. */
export async function checkDatabaseIntegrityWithProgress(
  path: string,
  window: { show: () => void; close: () => void },
): Promise<IntegrityOutcome> {
  const progress = startupProgress({
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    show: window.show,
    close: window.close,
  });
  progress.begin();
  try {
    return await checkDatabaseIntegrity(path);
  } finally {
    progress.end();
  }
}
