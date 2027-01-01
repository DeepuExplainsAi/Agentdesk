// Spec file 03, row 135 (AUD-03-068-A): agent-managed tables in the shared database, under a 256 MiB total cap, with a
// reserved catalog table that records each table's creator and schema. Direct-SQL protection of the catalog is not built:
// node:sqlite has no authorizer (see AUD-01-003), so the catalog is protected by the API only.
import type { DatabaseSync } from 'node:sqlite';

export const AGENT_TABLE_CATALOG = 'agent_table_catalog';
export const AGENT_TABLE_CAP_BYTES = 256 * 1024 * 1024;

const IDENT = /^[a-z][a-z0-9_]{0,62}$/;
const COLUMN_TYPES = new Set(['TEXT', 'INTEGER', 'REAL']);

export type AgentColumn = { name: string; type: 'TEXT' | 'INTEGER' | 'REAL' };

function ensureCatalog(db: DatabaseSync): void {
  db.exec(`CREATE TABLE IF NOT EXISTS ${AGENT_TABLE_CATALOG}(
    table_name TEXT PRIMARY KEY CHECK(length(table_name)>0),
    creator_agent_id TEXT NOT NULL CHECK(length(creator_agent_id)>0),
    schema_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`);
}

export function createAgentTable(
  db: DatabaseSync,
  input: { creatorAgentId: string; name: string; columns: AgentColumn[] },
  options: { capBytes?: number } = {},
): void {
  const { creatorAgentId, name, columns } = input;
  if (name === AGENT_TABLE_CATALOG || name.startsWith('sqlite_'))
    throw new Error('Table name is reserved');
  if (!IDENT.test(name)) throw new Error('Table name is not a valid identifier');
  if (!creatorAgentId) throw new Error('Creator agent is required');
  if (columns.length === 0) throw new Error('A table needs at least one column');
  const seen = new Set<string>();
  for (const column of columns) {
    if (!IDENT.test(column.name) || seen.has(column.name))
      throw new Error('Column name is not a valid identifier');
    if (!COLUMN_TYPES.has(column.type)) throw new Error('Unsupported column type');
    seen.add(column.name);
  }
  ensureCatalog(db);
  const capBytes = options.capBytes ?? AGENT_TABLE_CAP_BYTES;
  const pages = (db.prepare('PRAGMA page_count').get() as { page_count: number }).page_count;
  const pageSize = (db.prepare('PRAGMA page_size').get() as { page_size: number }).page_size;
  if (pages * pageSize >= capBytes) throw new Error('Database is at the agent table cap');
  const ddl = columns.map((c) => `${c.name} ${c.type}`).join(', ');
  db.exec('BEGIN');
  try {
    db.exec(`CREATE TABLE ${name}(${ddl})`);
    db.prepare(`INSERT INTO ${AGENT_TABLE_CATALOG} VALUES(?,?,?,?)`).run(
      name,
      creatorAgentId,
      JSON.stringify(columns),
      new Date().toISOString(),
    );
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function listAgentTables(
  db: DatabaseSync,
): { table_name: string; creator_agent_id: string; schema_json: string; created_at: string }[] {
  ensureCatalog(db);
  return db
    .prepare(
      `SELECT table_name, creator_agent_id, schema_json, created_at FROM ${AGENT_TABLE_CATALOG} ORDER BY table_name`,
    )
    .all() as {
    table_name: string;
    creator_agent_id: string;
    schema_json: string;
    created_at: string;
  }[];
}
