import { Worker } from 'node:worker_threads';
import { startupProgress } from '../shared/startup-progress';

export type IntegrityOutcome = { ok: boolean; result: string };

/** Detailed outcome: the busy timeout the worker connection ran with and each table's quick check. */
export type IntegrityDetail = IntegrityOutcome & {
  busyTimeoutMs: number;
  tables: { name: string; ok: boolean }[];
};

/** Runs the quick check on each table of a database file in a background worker thread. */
export function checkDatabaseIntegrity(path: string): Promise<IntegrityOutcome> {
  return checkDatabaseDetail(path).then(({ ok, result }) => ({ ok, result }));
}

/** The same check, returning the busy timeout and per-table results. */
export function checkDatabaseDetail(path: string): Promise<IntegrityDetail> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./db-integrity-worker.mjs', import.meta.url), {
      workerData: { path },
    });
    let settled = false;
    worker.once('message', (message: Partial<IntegrityDetail>) => {
      settled = true;
      resolve({
        ok: !!message.ok,
        result: String(message.result ?? ''),
        busyTimeoutMs: Number(message.busyTimeoutMs ?? 0),
        tables: Array.isArray(message.tables) ? message.tables : [],
      });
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
  timers: {
    setTimer: (fn: () => void, ms: number) => unknown;
    clearTimer: (handle: unknown) => void;
  } = {
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  },
): Promise<IntegrityOutcome> {
  const progress = startupProgress({
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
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
