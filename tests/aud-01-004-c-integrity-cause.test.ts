import { it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { classifyDatabaseError } from '../server/db-error-class';
import { runIntegrityWorker } from '../server/integrity-worker';

// Spec file 01, row 1 (startup database integrity worker): the low 8 bits of the engine error code decide the cause.
// 11 is database corruption; 26 is a file that is not a database. Anything else is other.
it('classifies low 8-bit engine codes: 11 corrupt, 26 not-database, other otherwise', () => {
  expect(classifyDatabaseError({ errcode: 11 })).toBe('corrupt');
  expect(classifyDatabaseError({ errcode: 267 })).toBe('corrupt'); // SQLITE_CORRUPT_VTAB: low 8 bits are 11
  expect(classifyDatabaseError({ errcode: 26 })).toBe('not-database');
  expect(classifyDatabaseError({ errcode: 14 })).toBe('other');
  expect(classifyDatabaseError({})).toBe('other');
  expect(classifyDatabaseError(null)).toBe('other');
});

it('reports a file that is not a database with cause not-database', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-integrity-cause-'));
  const path = join(dir, 'agentdesk.db');
  writeFileSync(path, Buffer.alloc(4096, 0x41));
  const result = await runIntegrityWorker(path);
  expect(result.status).toBe('failed');
  expect(result.cause).toBe('not-database');
});

it('reports a healthy database with no cause', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-integrity-ok-'));
  const path = join(dir, 'agentdesk.db');
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE t (v INTEGER); INSERT INTO t VALUES (1);');
  db.close();
  const result = await runIntegrityWorker(path);
  expect(result.status).toBe('ok');
  expect(result.cause).toBeUndefined();
});
