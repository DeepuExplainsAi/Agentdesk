import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03, row 36 (Schema Migrations Log): the applied timestamp is Text. New tables declare applied_at TEXT and
// every new row is written as an ISO 8601 string. An older file that still declares INTEGER keeps its rows as they are.
function tableType(db: any): string {
  const cols = db.prepare('PRAGMA table_info(migrations)').all() as {
    name: string;
    type: string;
  }[];
  return cols.find((c) => c.name === 'applied_at')?.type ?? '';
}

it('declares applied_at TEXT in a new database and writes ISO text for every row', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mig-log-'));
  const store = new Store(dir);
  expect(tableType(store.db)).toBe('TEXT');
  const rows = store.db.prepare('SELECT applied_at FROM migrations').all() as {
    applied_at: unknown;
  }[];
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(typeof row.applied_at).toBe('string');
    expect(Number.isNaN(Date.parse(String(row.applied_at)))).toBe(false);
  }
  store.db.close();
});

it('opens an older file whose applied_at column is INTEGER and leaves its rows unchanged', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mig-log-old-'));
  const first = new Store(dir);
  // Rebuild the log with the old INTEGER column, as an older build created it.
  first.db.exec(`
    CREATE TABLE migrations_old (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL);
    INSERT INTO migrations_old SELECT version, 1700000000000 FROM migrations;
    DROP TABLE migrations;
    ALTER TABLE migrations_old RENAME TO migrations;
  `);
  first.db.close();
  const reopened = new Store(dir);
  expect(tableType(reopened.db)).toBe('INTEGER');
  const types = new Set(
    (
      reopened.db.prepare('SELECT typeof(applied_at) AS t FROM migrations').all() as { t: string }[]
    ).map((r) => r.t),
  );
  expect([...types]).toEqual(['integer']);
  reopened.db.close();
});
