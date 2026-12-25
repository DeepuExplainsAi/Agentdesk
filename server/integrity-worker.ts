// AUD-03-003 startup integrity check: a 20-row quick integrity check in a dedicated worker thread,
// bounded by a 5,000 ms timeout. The worker opens the database read-only and reports its own result.
import { Worker } from 'node:worker_threads';

export const INTEGRITY_WORKER_TIMEOUT_MS = 5000;

// failed: the check ran and did not pass, or the file could not be read as a database. error: the worker itself crashed.
export interface IntegrityWorkerResult {
  status: 'ok' | 'failed' | 'timeout' | 'error';
  detail: string;
  /** Set when the check threw: corrupt (low 8 bits 11), not-database (26), or other. See db-error-class.ts. */
  cause?: 'corrupt' | 'not-database' | 'other';
  /** The busy timeout the read-only connection ran with (spec file 01 row 1: 5,000 ms). Set on a successful check. */
  busyTimeoutMs?: number;
}

const WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');
try {
  const db = new DatabaseSync(workerData.path, { readOnly: true });
  db.exec('PRAGMA busy_timeout = 5000');
  const busyTimeoutMs = Number(db.prepare('PRAGMA busy_timeout').get().timeout);
  const rows = db.prepare('PRAGMA quick_check(20)').all().map((r) => String(Object.values(r)[0]));
  db.close();
  const ok = rows.length === 1 && rows[0] === 'ok';
  parentPort.postMessage({ status: ok ? 'ok' : 'failed', detail: rows.join('; '), busyTimeoutMs });
} catch (error) {
  // Same rule as server/db-error-class.ts: low 8 bits 11 is corrupt, 26 is not a database.
  const low = error && typeof error.errcode === 'number' ? error.errcode & 0xff : -1;
  const cause = low === 11 ? 'corrupt' : low === 26 ? 'not-database' : 'other';
  parentPort.postMessage({ status: 'failed', detail: String(error && error.message ? error.message : error), cause });
}
`;

export function runIntegrityWorker(
  path: string,
  options: { timeoutMs?: number } = {},
): Promise<IntegrityWorkerResult> {
  const timeoutMs = options.timeoutMs ?? INTEGRITY_WORKER_TIMEOUT_MS;
  return new Promise((resolve) => {
    let settled = false;
    const worker = new Worker(WORKER_SOURCE, { eval: true, workerData: { path } });
    const finish = (result: IntegrityWorkerResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      resolve(result);
    };
    const timer = setTimeout(
      () => finish({ status: 'timeout', detail: `no result within ${timeoutMs} ms` }),
      timeoutMs,
    );
    worker.once('message', (message: IntegrityWorkerResult) => finish(message));
    worker.once('error', (error) => finish({ status: 'error', detail: error.message }));
    worker.once('exit', () =>
      finish({ status: 'error', detail: 'worker exited without a result' }),
    );
  });
}
