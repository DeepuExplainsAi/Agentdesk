// Spec file 01 section 4.1 (Agent Shared Database Host) for row 045 (AUD-01-045-A): per-tenant database files.
// At most 8 files are open; the least recently used is closed first. Each file gets trusted schema OFF, a
// 65,536-page maximum, a 2,000 ms busy wait and schema version 1. A file on another schema version is refused.
import { DatabaseSync } from 'node:sqlite';

export const AGENT_DB_LIMITS = {
  maxOpen: 8,
  maxPages: 65536,
  busyTimeoutMs: 2000,
  schemaVersion: 1,
} as const;

function configure(db: DatabaseSync) {
  db.exec(
    `PRAGMA busy_timeout = ${AGENT_DB_LIMITS.busyTimeoutMs}; PRAGMA trusted_schema = OFF; PRAGMA max_page_count = ${AGENT_DB_LIMITS.maxPages};`,
  );
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number };
  if (row.user_version === 0) db.exec(`PRAGMA user_version = ${AGENT_DB_LIMITS.schemaVersion}`);
  else if (row.user_version !== AGENT_DB_LIMITS.schemaVersion)
    throw new Error('Unsupported agent database schema version');
}

export class AgentDbSupervisor {
  // Map insertion order is the LRU order: the first entry is the least recently used.
  private open = new Map<string, DatabaseSync>();

  get(path: string): DatabaseSync {
    const hit = this.open.get(path);
    if (hit) {
      this.open.delete(path);
      this.open.set(path, hit);
      return hit;
    }
    const db = new DatabaseSync(path);
    try {
      configure(db);
    } catch (err) {
      db.close();
      throw err;
    }
    this.open.set(path, db);
    while (this.open.size > AGENT_DB_LIMITS.maxOpen) {
      const oldest = this.open.keys().next().value as string;
      this.open.get(oldest)?.close();
      this.open.delete(oldest);
    }
    return db;
  }

  get openCount(): number {
    return this.open.size;
  }

  isOpen(path: string): boolean {
    return this.open.has(path);
  }

  closeAll(): void {
    for (const db of this.open.values()) db.close();
    this.open.clear();
  }
}
