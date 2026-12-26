import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { verifyDatabase, VERIFY_TIMEOUT_MS } from '../server/db-verify';

// Spec file 04 (AUD-04-026-C): a read-only verification worker inspects the database on its own thread,
// with a 5,000 ms timeout. It never changes the file.
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-verify-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

it('the verification timeout is 5,000 ms', () => {
  expect(VERIFY_TIMEOUT_MS).toBe(5000);
});

it('a healthy database verifies ok, and the file bytes are unchanged', async () => {
  const path = join(dir, 'good.db');
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE t(x); INSERT INTO t VALUES (1);');
  db.close();
  const before = readFileSync(path);
  expect(await verifyDatabase(path)).toEqual({ ok: true, problems: [] });
  expect(readFileSync(path).equals(before)).toBe(true);
});

it('a damaged file reports a problem instead of passing', async () => {
  const path = join(dir, 'bad.db');
  writeFileSync(path, Buffer.alloc(8192, 0x41));
  const result = await verifyDatabase(path);
  expect(result.ok).toBe(false);
  expect(result.problems.length).toBeGreaterThan(0);
});

it('a verifier that never answers is stopped at the timeout', async () => {
  const path = join(dir, 'hang.db');
  writeFileSync(path, '');
  await expect(verifyDatabase(path, { timeoutMs: 200, script: 'setInterval(() => {}, 1000);' })).rejects.toThrow(
    /timed out/i,
  );
});
