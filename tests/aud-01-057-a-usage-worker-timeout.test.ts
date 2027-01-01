import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { aggregateUsageWithMeta } from '../server/usage-report';

// Spec file 01, section 8.9 row 4 (AUD-01-057): the usage and recap worker uses a dedicated read-only connection with a
// 5,000 ms timeout. The worker reports the busy timeout it ran with, so the test reads the real value.
it('the usage worker connection runs with a 5,000 ms busy timeout and reports the usage rows', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-057-'));
  try {
    const path = join(dir, 'agentdesk.db');
    const db = new DatabaseSync(path);
    db.exec('CREATE TABLE deliveries(id TEXT PRIMARY KEY, agent_id TEXT, created_at INTEGER, data TEXT)');
    db.prepare('INSERT INTO deliveries VALUES(?,?,?,?)').run('d1', 'a1', 1000, JSON.stringify({ usage: { promptTokens: 3, completionTokens: 2, cost: 0.5 } }));
    db.close();
    const out = await aggregateUsageWithMeta(path, { since: 0, until: 2000 });
    expect(out.busyTimeoutMs).toBe(5000);
    expect(out.report).toEqual([{ agentId: 'a1', turns: 1, tokens: 5, cost: 0.5 }]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
