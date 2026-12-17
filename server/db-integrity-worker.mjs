// Background worker for the startup database integrity check (spec file 00, row 222).
// Plain ESM so the worker thread can load it without a TypeScript loader.
import { parentPort, workerData } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';

try {
  const db = new DatabaseSync(workerData.path, { readOnly: true });
  try {
    const row = db.prepare('PRAGMA integrity_check').get();
    const result = String(row?.integrity_check ?? '');
    parentPort.postMessage({ ok: result === 'ok', result });
  } finally {
    db.close();
  }
} catch {
  // The message stays generic: the file path and driver text are not sent back.
  parentPort.postMessage({ ok: false, result: 'unreadable' });
}
