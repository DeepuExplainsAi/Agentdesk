import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  createAgentTable,
  listAgentTables,
  AGENT_TABLE_CATALOG,
  AGENT_TABLE_CAP_BYTES,
} from '../server/agent-tables';

// Spec file 03, row 135 (Agent Shared-Tables DB): agent-managed tables inside a total DB cap of 256 MiB, with a reserved
// metadata catalog that records each table's creator and schema.
function open(): DatabaseSync {
  const db = new DatabaseSync(join(mkdtempSync(join(tmpdir(), 'ad-agent-tables-')), 'shared.db'));
  return db;
}

it('creates a table and records its creator and schema in the catalog', () => {
  const db = open();
  createAgentTable(db, {
    creatorAgentId: 'agent-7',
    name: 'notes',
    columns: [{ name: 'body', type: 'TEXT' }],
  });
  const names = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='notes'")
    .all();
  expect(names.length).toBe(1);
  const [row] = listAgentTables(db);
  expect(row).toMatchObject({ table_name: 'notes', creator_agent_id: 'agent-7' });
  expect(JSON.parse(row.schema_json)).toEqual([{ name: 'body', type: 'TEXT' }]);
  expect(Number.isNaN(Date.parse(row.created_at))).toBe(false);
  db.close();
});

it('refuses the reserved catalog name, bad identifiers and column types outside TEXT, INTEGER and REAL', () => {
  const db = open();
  const base = { creatorAgentId: 'a', columns: [{ name: 'v', type: 'TEXT' as const }] };
  expect(() => createAgentTable(db, { ...base, name: AGENT_TABLE_CATALOG })).toThrow(/reserved/);
  expect(() => createAgentTable(db, { ...base, name: 'bad name; DROP' })).toThrow(/identifier/);
  expect(() => createAgentTable(db, { ...base, name: 'sqlite_x' })).toThrow(/reserved/);
  expect(() =>
    createAgentTable(db, {
      creatorAgentId: 'a',
      name: 'blob_t',
      columns: [{ name: 'b', type: 'BLOB' as never }],
    }),
  ).toThrow(/column type/);
  db.close();
});

it('refuses a new table when the database is at the 256 MiB cap', () => {
  const db = open();
  expect(AGENT_TABLE_CAP_BYTES).toBe(256 * 1024 * 1024);
  // A cap of one byte means any existing page exceeds it, so the next create is refused.
  db.exec('CREATE TABLE seed (v INTEGER)');
  expect(() =>
    createAgentTable(
      db,
      { creatorAgentId: 'a', name: 'late', columns: [{ name: 'v', type: 'INTEGER' }] },
      { capBytes: 1 },
    ),
  ).toThrow(/cap/);
  db.close();
});
