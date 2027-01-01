import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { aggregateUsageWithMeta } from '../server/usage-report';

// Spec file 01, section 8.9 row 4 (AUD-01-057): the usage worker opens a database file written by an
// older migration (version 1 only: no audit, auth or later tables) and reads the deliveries it needs.
it('reads usage from a version 1 database file written before later migrations', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-usage-old-'));
  const path = join(dir, 'agentdesk.db');
  try {
    const db = new DatabaseSync(path);
    db.exec(`
      CREATE TABLE migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL);
      CREATE TABLE documents (collection TEXT NOT NULL,id TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(collection,id));
      CREATE TABLE messages(id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL,created_at INTEGER NOT NULL,data TEXT NOT NULL);
      CREATE INDEX messages_conversation ON messages(conversation_id,created_at,id);
      CREATE TABLE deliveries(id TEXT PRIMARY KEY,agent_id TEXT NOT NULL,client_message_id TEXT NOT NULL UNIQUE,queue_order INTEGER NOT NULL,created_at INTEGER NOT NULL,status TEXT NOT NULL,data TEXT NOT NULL);
      CREATE INDEX deliveries_queue ON deliveries(agent_id,status,queue_order,created_at,id);
    `);
    db.prepare('INSERT INTO migrations (version, applied_at) VALUES (1, 1)').run();
    const insert = db.prepare(
      'INSERT INTO deliveries (id, agent_id, client_message_id, queue_order, created_at, status, data) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    insert.run('d1', 'agent-a', 'c1', 1, 1000, 'complete', JSON.stringify({ usage: { promptTokens: 10, completionTokens: 5, cost: 0.25 } }));
    insert.run('d2', 'agent-a', 'c2', 2, 2000, 'complete', JSON.stringify({ usage: { promptTokens: 1, completionTokens: 1, cost: 0.5 } }));
    insert.run('d3', 'agent-b', 'c3', 3, 9999999, 'complete', JSON.stringify({ usage: { promptTokens: 99, completionTokens: 99, cost: 9 } }));
    db.close();

    const out = await aggregateUsageWithMeta(path, { since: 0, until: 5000 });
    expect(out.report).toEqual([{ agentId: 'agent-a', turns: 2, tokens: 17, cost: 0.75 }]);
    expect(out.busyTimeoutMs).toBe(5000);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
