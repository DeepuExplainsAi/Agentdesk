import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { startDbSupervisor, DB_HOST_MAX_ROWS } from '../server/db-supervisor';

// Spec file 00, row 218 (Agent Relational Database Supervisor Utility Process): an isolated host process
// answers structured queries only. Collections are allow-listed, rows are capped, and there is no raw SQL.
it('answers an allowed structured query from the isolated host process', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-db-sup-'));
  const store = new Store(dir);
  for (const [id, name] of [['a1', 'Ada'], ['a2', 'Bo'], ['a3', 'Ada']])
    store.put('agentNotes', { id, name, text: 'note ' + id });
  store.close();
  const supervisor = await startDbSupervisor({ dbPath: join(dir, 'agentdesk.db'), allowed: ['agentNotes'] });
  try {
    const rows = await supervisor.query({ collection: 'agentNotes', limit: 10 });
    expect(rows.map((r: any) => r.id).sort()).toEqual(['a1', 'a2', 'a3']);
    const filtered = await supervisor.query({ collection: 'agentNotes', filter: { name: 'Ada' }, limit: 10 });
    expect(filtered.map((r: any) => r.id).sort()).toEqual(['a1', 'a3']);
    const limited = await supervisor.query({ collection: 'agentNotes', limit: 2 });
    expect(limited).toHaveLength(2);
  } finally {
    await supervisor.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 20000);

it('refuses a collection that is not allow-listed, an oversized row limit, and a bad filter', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-db-sup2-'));
  new Store(dir).close();
  const supervisor = await startDbSupervisor({ dbPath: join(dir, 'agentdesk.db'), allowed: ['agentNotes'] });
  try {
    await expect(supervisor.query({ collection: 'secrets', limit: 1 })).rejects.toThrow(/not available/i);
    await expect(
      supervisor.query({ collection: 'agentNotes', limit: DB_HOST_MAX_ROWS + 1 }),
    ).rejects.toThrow(/row limit/i);
    await expect(
      supervisor.query({ collection: 'agentNotes', limit: 1, filter: { "x'; DROP": 1 } as any }),
    ).rejects.toThrow(/filter/i);
    expect(DB_HOST_MAX_ROWS).toBe(200);
  } finally {
    await supervisor.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 20000);
