// Background worker for the startup database integrity check (spec file 01, section 8.9 row 1; spec file 00 row 222).
// Plain ESM so the worker thread can load it without a TypeScript loader.
import { parentPort, workerData } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';

// Spec: dedicated read-only connection with a 5,000 ms busy timeout.
const BUSY_TIMEOUT_MS = 5000;
// SQLite primary error codes that the check classifies (spec: corruption 11, non-database 26).
const SQLITE_CORRUPT = 11;
const SQLITE_NOTADB = 26;

function quoteIdentifier(name) {
  return '"' + String(name).replace(/"/g, '""') + '"';
}

function classify(error) {
  const primary = Number(error?.errcode ?? 0) & 0xff;
  if (primary === SQLITE_CORRUPT) return 'corrupt';
  if (primary === SQLITE_NOTADB) return 'not-a-database';
  return 'unreadable';
}

function passed(rows) {
  return rows.length === 1 && String(Object.values(rows[0])[0]) === 'ok';
}

try {
  const db = new DatabaseSync(workerData.path, { readOnly: true });
  try {
    db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
    const busyTimeoutMs = Number(db.prepare('PRAGMA busy_timeout').get()?.timeout ?? 0);
    const names = db
      .prepare(
        "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all()
      .map((row) => String(row.name));
    const tables = names.map((name) => ({
      name,
      ok: passed(db.prepare(`PRAGMA quick_check(${quoteIdentifier(name)})`).all()),
    }));
    if (names.length === 0) {
      tables.push({ name: '', ok: passed(db.prepare('PRAGMA quick_check').all()) });
    }
    const ok = tables.every((t) => t.ok);
    // The message stays generic: no file path and no driver text is sent back.
    parentPort.postMessage({ ok, result: ok ? 'ok' : 'corrupt', busyTimeoutMs, tables });
  } finally {
    db.close();
  }
} catch (error) {
  parentPort.postMessage({
    ok: false,
    result: classify(error),
    busyTimeoutMs: BUSY_TIMEOUT_MS,
    tables: [],
  });
}
