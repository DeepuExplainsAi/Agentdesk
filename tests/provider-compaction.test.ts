import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { compactTurn } from '../server/compaction';
import type { Delivery, Message } from '../shared/types';
it('publishes compacting while keeping the turn running, clears on failure, and bypasses early compaction in model-limit mode', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-compacting-')),
    core = new Core(new Store(dir));
  try {
    const a = await core.execute('agent.create', { name: 'Long context' });
    const d = {
      id: 'turn',
      agentId: a.id,
      conversationId: a.id,
      text: 'Latest',
      clientMessageId: 'turn',
      status: 'running',
      queueOrder: 0,
      createdAt: 1,
      lane: 'main',
    } as Delivery;
    core.delivery(d);
    const history = [0, 1, 2].map((i) => ({
      id: 'm' + i,
      conversationId: a.id,
      agentId: a.id,
      role: 'assistant',
      text: 'x'.repeat(1600),
      status: 'complete',
      createdAt: i,
      pinned: false,
    })) as Message[];
    const changes: (string | undefined)[] = [];
    core.events.on('change', () => changes.push(core.getDelivery(d.id).contextState));
    const work = compactTurn(core, d, history, 1024);
    expect(core.getDelivery(d.id)).toMatchObject({ status: 'running', contextState: 'compacting' });
    expect((await work)[0].role).toBe('system');
    expect(changes).toContain('compacting');
    expect(changes.at(-1)).toBeUndefined();
    expect(core.getDelivery(d.id).contextState).toBeUndefined();
    expect(await compactTurn(core, d, history, 1024, false)).toBe(history);
    expect(core.getDelivery(d.id).contextState).toBeUndefined();
    const failure = compactTurn(
      core,
      d,
      [...history, { ...history[0], text: 'x'.repeat(4000) }],
      1024,
    );
    await expect(failure).rejects.toThrow('Latest message exceeds');
    expect(core.getDelivery(d.id)).toMatchObject({ status: 'running' });
    expect(core.getDelivery(d.id).contextState).toBeUndefined();
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
