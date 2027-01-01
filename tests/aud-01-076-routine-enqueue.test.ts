import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { Routines } from '../server/routines';

// Spec file 01 section 7.1 (AUD-01-076), routine source: a routine run writes its queued delivery before any run starts.
// Proof test: no runtime is attached, so the delivery must stay queued after the run command returns.
it('a manual routine run writes a queued delivery with the routine prompt before any runtime starts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-routine-enqueue-'));
  const core = new Core(new Store(dir));
  try {
    new Routines(core);
    const agent = (await core.execute('agent.create', { name: 'Routine source', provider: 'demo', model: 'demo-v1' })) as any;
    const routine = (await core.execute('routine.save', {
      name: 'Daily check',
      agentId: agent.id,
      prompt: 'routine-prompt-marker',
      kind: 'daily',
      time: '09:00',
      cron: '',
      timezone: 'UTC',
      enabled: false,
      startAt: Date.now() + 3600000,
    })) as any;
    await core.execute('routine.run', { id: routine.id, requestId: 'proof-run-1' });
    const queued = core
      .snapshot()
      .deliveries.filter((d: any) => d.text === 'routine-prompt-marker' && d.status === 'queued');
    expect(queued.length).toBe(1);
    expect(queued[0].agentId).toBe(agent.id);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
