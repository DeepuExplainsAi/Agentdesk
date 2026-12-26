import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { compactTurn, noteTurnToolCalls } from '../server/compaction';
import { recordSessionEvent } from '../server/session-state';
import type { Delivery, Message } from '../shared/types';

// Spec file 01 row 83 (AUD-01-083): handoff compaction stops after three unproductive handoffs in a row; two
// consecutive session failures reset the provider session affinity.
it('two consecutive session failures clear the stored provider session id, and one failure keeps it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-affinity-'));
  const store = new Store(dir);
  try {
    const ref = { id: 'agent-conv', agentId: 'agent', conversationId: 'conv' };
    store.put('runnerSessions', { ...ref, sessionId: 'S1' });
    expect(recordSessionEvent(store, ref, 'turn-error').state).toBe('active');
    expect(store.get<any>('runnerSessions', ref.id)).toMatchObject({ sessionId: 'S1' });
    expect(recordSessionEvent(store, ref, 'turn-error').state).toBe('failed');
    const row = store.get<any>('runnerSessions', ref.id);
    expect(row.sessionId).toBeUndefined();
    expect(row).toMatchObject({ agentId: 'agent', conversationId: 'conv', state: 'failed' });
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('after three unproductive handoffs the handoff stage is skipped, and a productive turn re-opens it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-compaction-loop-'));
  const core = new Core(new Store(dir));
  try {
    const a = await core.execute('agent.create', { name: 'Loop guard' });
    const d = {
      id: 'turn-loop',
      agentId: a.id,
      conversationId: a.id,
      text: 'Latest',
      clientMessageId: 'turn-loop',
      status: 'running',
      queueOrder: 0,
      createdAt: 1,
      lane: 'main',
    } as Delivery;
    core.delivery(d);
    const history = (): Message[] =>
      [0, 1, 2].map((i) => ({
        id: 'm' + i,
        conversationId: a.id,
        agentId: a.id,
        role: 'assistant',
        text: 'x'.repeat(1600),
        status: 'complete',
        createdAt: i,
        pinned: false,
      })) as Message[];
    const phases: (string | undefined)[] = [];
    core.events.on('change', () => phases.push(core.getDelivery(d.id).contextState));
    for (let i = 0; i < 3; i++) await compactTurn(core, d, history(), 1024);
    const compactingCount = () => phases.filter((p) => p === 'compacting').length;
    const before = compactingCount();
    await compactTurn(core, d, history(), 1024);
    expect(compactingCount()).toBe(before);
    noteTurnToolCalls(a.id, 3);
    await compactTurn(core, d, history(), 1024);
    expect(compactingCount()).toBeGreaterThan(before);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
