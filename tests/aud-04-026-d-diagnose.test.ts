import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { diagnoseDatabase } from '../server/db-verify';
import { isDamaged, assertSafeToOverwrite } from '../server/damaged-database';

// Spec file 04 (AUD-04-026-D): the verification result feeds the damaged flag. A failed check marks the
// database damaged, so recovery flows refuse to overwrite it. A healthy check leaves the flag alone.
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-diagnose-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

it('a healthy database is not marked damaged', async () => {
  const path = join(dir, 'good.db');
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE t(x);');
  db.close();
  const report = await diagnoseDatabase(dir, path);
  expect(report.ok).toBe(true);
  expect(isDamaged(dir)).toBe(false);
  expect(() => assertSafeToOverwrite(dir)).not.toThrow();
});

it('a corrupt database is marked damaged and cannot be overwritten', async () => {
  const path = join(dir, 'bad.db');
  writeFileSync(path, Buffer.alloc(8192, 0x42));
  const report = await diagnoseDatabase(dir, path);
  expect(report.ok).toBe(false);
  expect(report.problems.length).toBeGreaterThan(0);
  expect(isDamaged(dir)).toBe(true);
  expect(() => assertSafeToOverwrite(dir)).toThrow(/damaged/i);
});
