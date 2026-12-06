import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
let c: Core, dir: string, a: any;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-queue-'));
  c = new Core(new Store(dir));
  a = await c.execute('agent.create', { name: 'Ada' });
});
afterEach(() => {
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});
it('deduplicates client messages atomically', async () => {
  const input = { agentId: a.id, clientMessageId: 'client-1', text: 'Hello' };
  const x = await c.execute('message.send', input);
  const y = await c.execute('message.send', input);
  expect(y.id).toBe(x.id);
  expect(c.snapshot().messages).toHaveLength(1);
  expect(c.snapshot().deliveries).toHaveLength(1);
  await expect(c.execute('message.send', { ...input, text: 'Changed' })).rejects.toThrow(
    'already used',
  );
});
it('holds, edits, reorders and deletes only queued deliveries', async () => {
  const d = await c.execute('message.send', {
    agentId: a.id,
    clientMessageId: 'client-1',
    text: 'One',
  });
  await c.execute('queue.update', { id: d.id, hold: true, text: 'Edited', queueOrder: 0 });
  expect(c.getDelivery(d.id).status).toBe('held');
  expect(c.getMessage(d.id).text).toBe('Edited');
  await c.execute('queue.update', { id: d.id, hold: false });
  expect(c.getDelivery(d.id).status).toBe('queued');
  await c.execute('queue.delete', { id: d.id });
  expect(c.snapshot().deliveries).toHaveLength(0);
});
it('rejects messages in foreign conversations', async () => {
  await expect(
    c.execute('message.send', {
      agentId: a.id,
      conversationId: 'wrong',
      clientMessageId: 'client-1',
      text: 'One',
    }),
  ).rejects.toThrow('does not belong');
});
it('pins messages and refuses editing a running delivery', async () => {
  const d = await c.execute('message.send', {
    agentId: a.id,
    clientMessageId: 'client-1',
    text: 'One',
  });
  await c.execute('message.pin', { id: d.id, pinned: true });
  expect(c.getMessage(d.id).pinned).toBe(true);
  c.delivery({ ...d, status: 'running' });
  await expect(c.execute('queue.update', { id: d.id, text: 'No' })).rejects.toThrow('Only queued');
});
