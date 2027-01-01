import { it, expect } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { checkDatabaseDetail } from '../server/db-integrity';

// Spec file 01, section 8.9 row 1 (AUD-01-054): dedicated read-only connection with a 5,000 ms busy timeout;
// quick verification per table; error codes 11 (corrupt) and 26 (not a database) classified; any other open failure
// is reported as unreadable without the driver text.
function withDb(fn: (path: string) => Promise<void>) {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ad-054-'));
    try {
      await fn(join(dir, 'agentdesk.db'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

it(
  'the worker connection waits up to 5000 ms on a busy database',
  withDb(async (path) => {
    const db = new DatabaseSync(path);
    db.exec('CREATE TABLE t(id INTEGER)');
    db.close();
    const out = await checkDatabaseDetail(path);
    expect(out.busyTimeoutMs).toBe(5000);
  }),
);

it(
  'runs a quick check on each table and reports every table',
  withDb(async (path) => {
    const db = new DatabaseSync(path);
    db.exec('CREATE TABLE a(x); CREATE TABLE b(y); INSERT INTO a VALUES(1);');
    db.close();
    const out = await checkDatabaseDetail(path);
    expect(out.ok).toBe(true);
    expect(out.tables).toEqual([
      { name: 'a', ok: true },
      { name: 'b', ok: true },
    ]);
  }),
);

it(
  'classifies a file that is not a database (error 26) as not-a-database',
  withDb(async (path) => {
    writeFileSync(path, 'plain text, not sqlite '.repeat(200));
    const out = await checkDatabaseDetail(path);
    expect(out.ok).toBe(false);
    expect(out.result).toBe('not-a-database');
  }),
);

it(
  'reports a missing file as unreadable without the driver text',
  withDb(async (path) => {
    const out = await checkDatabaseDetail(path);
    expect(out.ok).toBe(false);
    expect(out.result).toBe('unreadable');
    expect(JSON.stringify(out)).not.toContain(path);
  }),
);

// Written after the worker change (not red-first). Before the change the worker had no error-code mapping and
// this case returned "unreadable". Page damage makes quick_check fail with error code 11.
it(
  'classifies a damaged page (error 11) as corrupt',
  withDb(async (path) => {
    const db = new DatabaseSync(path);
    db.exec('CREATE TABLE t(id INTEGER PRIMARY KEY, v TEXT)');
    const ins = db.prepare('INSERT INTO t(v) VALUES(?)');
    db.exec('BEGIN');
    for (let i = 0; i < 2000; i++) ins.run('row-' + i + '-' + 'x'.repeat(200));
    db.exec('COMMIT');
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    db.close();
    const buf = readFileSync(path);
    const pageSize = buf.readUInt16BE(16) || 65536;
    for (let i = pageSize + 100; i < pageSize + 900; i++) buf[i] = 0xff;
    writeFileSync(path, buf);
    const out = await checkDatabaseDetail(path);
    expect(out.ok).toBe(false);
    expect(out.result).toBe('corrupt');
  }),
);
