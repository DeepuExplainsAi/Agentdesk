// Spec file 01 section 4.1 (AUD-01-045-C): an agent query runs in a controlled child runtime and is stopped at the
// 5,000 ms statement deadline. The query runs in a worker thread; the worker is terminated when the deadline passes.
// The caps check (checkSharedQuery) runs on the calling thread before any worker starts.
import { Worker } from 'node:worker_threads';
import { checkSharedQuery, capRows } from './shared-db-limits';

export const AGENT_QUERY_DEADLINE_MS = 5000;

// The worker opens the tenant file with the same settings as the supervisor and refuses any file on another schema version.
const WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');
try {
  const db = new DatabaseSync(workerData.path);
  db.exec('PRAGMA busy_timeout = 2000; PRAGMA trusted_schema = OFF; PRAGMA max_page_count = 65536;');
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version === 0) db.exec('PRAGMA user_version = 1');
  else if (version !== 1) throw new Error('Unsupported agent database schema version');
  const rows = db.prepare(workerData.sql).all(...workerData.params);
  db.close();
  parentPort.postMessage({ ok: true, rows });
} catch (err) {
  parentPort.postMessage({ ok: false, message: String(err && err.message ? err.message : err) });
}
`;

export function runAgentQueryWithDeadline(
  path: string,
  sql: string,
  params: unknown[],
  deadlineMs: number = AGENT_QUERY_DEADLINE_MS,
): Promise<{ rows: Record<string, unknown>[]; truncated: boolean }> {
  const check = checkSharedQuery(sql, params);
  if (!check.ok) return Promise.reject(new Error(check.reason));
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_SOURCE, { eval: true, workerData: { path, sql, params } });
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };
    const timer = setTimeout(() => {
      finish(() => reject(new Error(`Query stopped: the ${deadlineMs} ms statement deadline passed`)));
      void worker.terminate();
    }, deadlineMs);
    worker.once('message', (message: { ok: boolean; rows?: Record<string, unknown>[]; message?: string }) => {
      finish(() => (message.ok ? resolve(capRows(message.rows ?? [])) : reject(new Error(message.message))));
      void worker.terminate();
    });
    worker.once('error', (err) => finish(() => reject(err)));
    worker.once('exit', () => finish(() => reject(new Error('Query worker exited without a result'))));
  });
}
