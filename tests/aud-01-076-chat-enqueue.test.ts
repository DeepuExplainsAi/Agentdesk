import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { Messaging } from '../server/messaging';
import { Secrets } from '../server/secrets';

// Spec file 01 section 7.1 (AUD-01-076), external chat source: an accepted inbound message writes its queued
// delivery before any run starts. Proof test: no runtime drains the queue, so the status must read 'queued'.
// Passes on first run (disclosed).
it('an accepted external chat message writes a queued delivery before any run starts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-chat-enqueue-'));
  const core = new Core(new Store(dir));
  try {
    const agent = (await core.execute('agent.create', { name: 'Chat source', provider: 'demo', model: 'demo-v1' })) as any;
    core.store.put('messaging', {
      id: 'conn-proof',
      kind: 'custom',
      enabled: true,
      allowed: ['alice'],
      agentId: agent.id,
      destination: 'proof-destination',
    } as any);
    const service = new Messaging(core, new Secrets(core.store));
    const result = (await service.incoming('conn-proof', {
      sender: 'alice',
      thread: 'thread-1',
      text: 'chat-source-marker',
      eventId: 'evt-1',
    })) as any;
    expect(result.duplicate).toBeUndefined();
    const queued = core
      .snapshot()
      .deliveries.filter((d: any) => d.text === 'chat-source-marker' && d.status === 'queued');
    expect(queued.length).toBe(1);
    expect(queued[0].agentId).toBe(agent.id);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
