import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { aggregateUsage } from '../server/usage-report';

// Spec file 00, row 225 (Usage Report Aggregation Worker Thread): historical token, cost and turn totals
// are computed on a worker thread for a time window, per agent.
it('totals turns, tokens and cost per agent for the window, computed in a worker thread', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-usage-'));
  const store = new Store(dir);
  const insert = store.db.prepare(
    'INSERT INTO deliveries(id,agent_id,client_message_id,queue_order,created_at,status,data) VALUES(?,?,?,?,?,?,?)',
  );
  const rows: [string, string, number, object][] = [
    ['d1', 'a', 1000, { usage: { promptTokens: 10, completionTokens: 5, cost: 0.25 } }],
    ['d2', 'a', 2000, { usage: { promptTokens: 1, completionTokens: 1, cost: 0.5 } }],
    ['d3', 'b', 3000, { usage: { promptTokens: 7, completionTokens: 3, cost: 0.1 } }],
    ['old', 'a', 10, { usage: { promptTokens: 999, completionTokens: 999, cost: 9 } }],
  ];
  rows.forEach(([id, agent, at, data], i) =>
    insert.run(id, agent, 'cmid-' + i, i, at, 'complete', JSON.stringify({ ...data, agentId: agent, createdAt: at })),
  );
  store.close();
  try {
    const report = await aggregateUsage(join(dir, 'agentdesk.db'), { since: 500, until: 5000 });
    const a = report.find((r) => r.agentId === 'a')!;
    expect(a).toMatchObject({ turns: 2, tokens: 17 });
    expect(a.cost).toBeCloseTo(0.75, 6);
    const b = report.find((r) => r.agentId === 'b')!;
    expect(b).toMatchObject({ turns: 1, tokens: 10 });
    expect(report.some((r) => r.turns === 0)).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
