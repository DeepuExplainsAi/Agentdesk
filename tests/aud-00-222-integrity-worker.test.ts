import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { checkDatabaseIntegrity, checkDatabaseIntegrityWithProgress } from '../server/db-integrity';

// Spec file 00, row 222 (Startup Database Integrity Worker Thread): validation runs in a background
// worker thread, and the progress window is shown only when validation runs past the threshold.
function withDb(fn: (path: string) => Promise<void>) {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ad-integrity-'));
    try {
      await fn(join(dir, 'agentdesk.db'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

it(
  'reports ok for a healthy database, checked in a worker thread',
  withDb(async (path) => {
    const db = new DatabaseSync(path);
    db.exec('CREATE TABLE t(id TEXT PRIMARY KEY, v TEXT); INSERT INTO t VALUES(\'a\', \'b\');');
    db.close();
    expect(await checkDatabaseIntegrity(path)).toEqual({ ok: true, result: 'ok' });
  }),
);

it(
  'reports a failure for a file that is not a database',
  withDb(async (path) => {
    writeFileSync(path, 'this is not a sqlite database'.repeat(200));
    const outcome = await checkDatabaseIntegrity(path);
    expect(outcome.ok).toBe(false);
  }),
);

it(
  'reports a failure for a missing file without throwing',
  withDb(async (path) => {
    expect((await checkDatabaseIntegrity(path)).ok).toBe(false);
  }),
);

it(
  'never shows the progress window for a check that finishes inside the threshold',
  withDb(async (path) => {
    const db = new DatabaseSync(path);
    db.exec('CREATE TABLE t(id INTEGER)');
    db.close();
    const calls: string[] = [];
    const outcome = await checkDatabaseIntegrityWithProgress(path, {
      show: () => calls.push('show'),
      close: () => calls.push('close'),
    });
    expect(outcome.ok).toBe(true);
    expect(calls).toEqual([]);
  }),
);
