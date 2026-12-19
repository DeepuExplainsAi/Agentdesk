import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { applyDatabaseCaps, MAX_PAGE_COUNT } from '../server/database-caps';

// Spec file 00 row 144 (AUD-01-046): trusted schema evaluation is OFF and the database may not grow past 65,536 pages
// (about 256 MiB at 4 KiB pages). SQLite itself enforces the page cap, so the test proves the cap, not only the read-back.
it('uses the spec page cap', () => {
  expect(MAX_PAGE_COUNT).toBe(65536);
});

it('turns trusted schema off and sets the page cap', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-046-'));
  try {
    const db = new DatabaseSync(join(dir, 'a.db'));
    applyDatabaseCaps(db);
    expect(db.prepare('PRAGMA trusted_schema').get()).toMatchObject({ trusted_schema: 0 });
    expect(db.prepare('PRAGMA max_page_count').get()).toMatchObject({ max_page_count: 65536 });
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('SQLite refuses growth past the page cap', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-046-grow-'));
  try {
    const db = new DatabaseSync(join(dir, 'b.db'));
    db.exec('PRAGMA max_page_count = 8');
    db.exec('CREATE TABLE t(v TEXT)');
    const insert = db.prepare('INSERT INTO t VALUES(?)');
    const big = 'x'.repeat(4000);
    let failed = false;
    for (let i = 0; i < 100 && !failed; i++) {
      try {
        insert.run(big);
      } catch {
        failed = true;
      }
    }
    expect(failed).toBe(true);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
