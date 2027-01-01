import { randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { commandSchemas } from '../shared/contracts';

// 0.96.7 delta (DLT-ADD-28 / DLT-ACT-004): "Stop background work" stops every background task of a
// conversation via conversation.activity.stopbackground. Background tasks are deliveries on the task lane.
function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/stopbg-'))));
}

it('the Action ID is registered and rejects a missing conversation', () => {
  const schema = (commandSchemas as any)['conversation.activity.stopbackground'];
  expect(schema).toBeTruthy();
  expect(schema.safeParse({}).success).toBe(false);
  expect(schema.safeParse({ conversationId: 'c1' }).success).toBe(true);
});

it('stops every background task of the conversation and leaves interactive turns running', async () => {
  const core = workspace();
  const agent = await core.execute('agent.create', { name: 'Worker' });
  const human = await core.execute('message.send', {
    agentId: agent.id,
    text: 'Interactive',
    clientMessageId: 'bg-human-' + randomUUID(),
  });
  const bgRunning = await core.execute('message.send', {
    agentId: agent.id,
    text: 'Background one',
    clientMessageId: 'bg-a-' + randomUUID(),
  });
  const bgQueued = await core.execute('message.send', {
    agentId: agent.id,
    text: 'Background two',
    clientMessageId: 'bg-b-' + randomUUID(),
  });
  core.delivery({ ...human, status: 'running' });
  core.delivery({ ...bgRunning, lane: 'task', status: 'running' });
  core.delivery({ ...bgQueued, lane: 'task', status: 'queued' });

  await core.execute('conversation.activity.stopbackground', { conversationId: human.conversationId });

  const byId = new Map(core.snapshot().deliveries.map((d: any) => [d.id, d]));
  expect((byId.get(bgRunning.id) as any).status).toBe('stopped');
  expect((byId.get(bgQueued.id) as any).status).toBe('stopped');
  expect((byId.get(human.id) as any).status).toBe('running');
  core.store.close();
});
