// Background worker that runs one WAL checkpoint (spec file 00, row 223). Plain ESM for the worker thread.
import { parentPort, workerData } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';

try {
  const db = new DatabaseSync(workerData.path);
  try {
    db.exec('PRAGMA busy_timeout=5000');
    const row = db.prepare('PRAGMA wal_checkpoint(PASSIVE)').get();
    parentPort.postMessage({
      ok: true,
      busy: Number(row.busy),
      log: Number(row.log),
      checkpointed: Number(row.checkpointed),
    });
  } finally {
    db.close();
  }
} catch {
  parentPort.postMessage({ ok: false });
}
