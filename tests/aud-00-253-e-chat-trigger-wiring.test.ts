import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Messaging } from '../server/messaging';
import { WorkflowTriggers } from '../server/workflow-triggers';
import { chatEvent } from '../shared/workflow-event-adapters';

// Spec file 00, row 253: an accepted chat message is a chat event for every enabled chat trigger.
let dir: string;
let core: Core;
let secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-chat-trigger-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

it('emits one chat event per accepted message and none for a duplicate or a refused sender', async () => {
  const agent = await core.execute('agent.create', { name: 'Fixture' });
  const transport = vi.fn(async () => new Response(JSON.stringify({ ok: true, result: [] }), { status: 200 }));
  const m = new Messaging(core, secrets, transport as any);
  const seen: { id: string; channel: string; user: string }[] = [];
  m.onMessage = (message) => seen.push(message);
  const saved = await core.execute('messaging.save', {
    kind: 'telegram',
    agentId: agent.id,
    token: 'fixture-connector',
    allowed: ['allowed'],
    destination: '42',
    enabled: true,
  });
  await expect(m.incoming(saved.id, { sender: 'denied', thread: '42', text: 'x', eventId: '1' })).rejects.toThrow();
  expect(seen).toEqual([]);
  await m.incoming(saved.id, { sender: 'allowed', thread: '42', text: 'hello', eventId: '1' });
  expect(seen).toEqual([{ id: `${saved.id}:1`, channel: '42', user: 'allowed' }]);
  await m.incoming(saved.id, { sender: 'allowed', thread: '42', text: 'hello', eventId: '1' });
  expect(seen.length).toBe(1);
});

it('dispatches a chat message only to enabled chat triggers', async () => {
  const triggers = new WorkflowTriggers(core);
  core.store.put('workflowTriggers', { id: 't-chat', workflowId: 'w1', kind: 'chat', enabled: true, cron: '', timezone: 'UTC' });
  core.store.put('workflowTriggers', { id: 't-off', workflowId: 'w1', kind: 'chat', enabled: false, cron: '', timezone: 'UTC' });
  core.store.put('workflowTriggers', { id: 't-mail', workflowId: 'w1', kind: 'email', enabled: true, cron: '', timezone: 'UTC' });
  const spy = vi.spyOn(triggers, 'event').mockResolvedValue(null);
  await triggers.dispatchChat({ id: 'c1', channel: '42', user: 'allowed' });
  expect(spy).toHaveBeenCalledTimes(1);
  expect(spy).toHaveBeenCalledWith('t-chat', chatEvent({ id: 'c1', channel: '42', user: 'allowed' }));
});
