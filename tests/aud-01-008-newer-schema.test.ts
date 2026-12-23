import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Store, NewerDatabaseError, HIGHEST_SUPPORTED_MIGRATION } from '../server/db';

// Spec file 01, row 4 (Setup and Database Version Verification): when the persisted schema version is newer than
// the running binary supports, startup refuses to downgrade or mutate data, records a halt marker, and does not
// open the application. The update-or-quit prompt is desktop UI and is not part of this test.
it('the binary supports migration 6 (matches the migrate calls)', () => {
  expect(HIGHEST_SUPPORTED_MIGRATION).toBe(26);
});

it('refuses a database whose migration version is newer, writes no data, and records a halt marker', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-newer-db-'));
  try {
    new Store(dir).close();
    const raw = new DatabaseSync(join(dir, 'agentdesk.db'));
    raw.prepare('INSERT INTO migrations VALUES(?,?)').run(27, 1);
    const before = raw.prepare('SELECT COUNT(*) AS n FROM migrations').get() as { n: number };
    raw.close();

    expect(() => new Store(dir)).toThrow(NewerDatabaseError);
    expect(existsSync(join(dir, 'newer-database-halt.json'))).toBe(true);
    const marker = JSON.parse(readFileSync(join(dir, 'newer-database-halt.json'), 'utf8'));
    expect(marker).toMatchObject({ persisted: 27, supported: 26 });

    const check = new DatabaseSync(join(dir, 'agentdesk.db'));
    const after = check.prepare('SELECT COUNT(*) AS n FROM migrations').get() as { n: number };
    const latest = check.prepare('SELECT MAX(version) AS v FROM migrations').get() as { v: number };
    check.close();
    expect(after.n).toBe(before.n);
    expect(latest.v).toBe(27);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('opens a database at the supported version normally', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-same-db-'));
  try {
    new Store(dir).close();
    const store = new Store(dir);
    expect(existsSync(join(dir, 'newer-database-halt.json'))).toBe(false);
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
