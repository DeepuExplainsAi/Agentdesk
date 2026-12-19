import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { startDbSupervisor } from '../server/db-supervisor';
import { RESULT_MAX_BYTES } from '../server/result-caps';

// Spec file 01, section 6 (AUD-01-047): the structured query path returns at most 256,000 bytes with a
// truncated flag, and refuses a result whose cell is over 2,000 characters.
it('truncates a result past 256,000 bytes and reports it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-query-caps-'));
  const store = new Store(dir);
  for (let i = 0; i < 200; i++) store.put('agentNotes', { id: 'n' + String(i).padStart(3, '0'), text: 'x'.repeat(1600) });
  store.close();
  const supervisor = await startDbSupervisor({ dbPath: join(dir, 'agentdesk.db'), allowed: ['agentNotes'] });
  try {
    const out = await supervisor.queryWithMeta({ collection: 'agentNotes', limit: 200 });
    expect(out.truncated).toBe(true);
    expect(out.rows.length).toBeLessThan(200);
    expect(Buffer.byteLength(JSON.stringify(out.rows), 'utf8')).toBeLessThanOrEqual(RESULT_MAX_BYTES);
  } finally {
    await supervisor.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 20000);

it('refuses the whole result when one cell is over 2,000 characters, and reports small results as untruncated', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-query-cell-'));
  const store = new Store(dir);
  store.put('agentNotes', { id: 'small', text: 'ok' });
  store.put('agentNotes', { id: 'big', text: 'y'.repeat(2001) });
  store.close();
  const supervisor = await startDbSupervisor({ dbPath: join(dir, 'agentdesk.db'), allowed: ['agentNotes'] });
  try {
    await expect(
      supervisor.queryWithMeta({ collection: 'agentNotes', filter: { id: 'big' }, limit: 5 }),
    ).rejects.toThrow(/2,000 characters/);
    const small = await supervisor.queryWithMeta({ collection: 'agentNotes', filter: { id: 'small' }, limit: 5 });
    expect(small).toEqual({ rows: [{ id: 'small', text: 'ok' }], truncated: false });
  } finally {
    await supervisor.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 20000);
