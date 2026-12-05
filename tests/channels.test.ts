import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
let c: Core, dir: string, a: any, b: any;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-channels-'));
  c = new Core(new Store(dir));
  a = await c.execute('agent.create', { name: 'Ada' });
  b = await c.execute('agent.create', { name: 'Atlas' });
});
afterEach(() => {
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});
it('validates lead membership and routes a mention to a member', async () => {
  await expect(
    c.execute('channel.save', { name: 'test', agentIds: [a.id], leadId: b.id }),
  ).rejects.toThrow('lead');
  const ch = await c.execute('channel.save', {
    name: 'test',
    agentIds: [a.id, b.id],
    leadId: a.id,
  });
  const d = await c.execute('message.send', {
    agentId: a.id,
    conversationId: ch.id,
    clientMessageId: 'channel-test',
    text: '@Atlas take a look',
  });
  expect(d.agentId).toBe(b.id);
  await c.execute('channel.archive', { id: ch.id, archived: true });
  await expect(
    c.execute('message.send', {
      agentId: a.id,
      conversationId: ch.id,
      clientMessageId: 'channel-test-2',
      text: 'Hello',
    }),
  ).rejects.toThrow('Restore');
});
it('branches into a separate thread with fresh message ids', async () => {
  const d = await c.execute('message.send', {
    agentId: a.id,
    clientMessageId: 'branch-test',
    text: 'Hello',
  });
  const t = await c.execute('thread.create', {
    agentId: a.id,
    name: 'Branch',
    sourceMessageId: d.id,
  });
  expect(c.snapshot().messages.filter((m) => m.conversationId === t.id)).toHaveLength(1);
  expect(c.snapshot().messages.find((m) => m.conversationId === t.id)?.id).not.toBe(d.id);
  await expect(
    c.execute('thread.create', { agentId: b.id, name: 'Wrong', sourceMessageId: d.id }),
  ).rejects.toThrow('another');
});
it('refuses deletion with pending deliveries', async () => {
  const t = await c.execute('thread.create', { agentId: a.id, name: 'Thread' });
  await c.execute('message.send', {
    agentId: a.id,
    conversationId: t.id,
    clientMessageId: 'thread-test',
    text: 'Hello',
  });
  await expect(c.execute('thread.delete', { id: t.id })).rejects.toThrow('clear the queue');
});
