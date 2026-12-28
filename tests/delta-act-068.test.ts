import { randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { commandSchemas } from '../shared/contracts';

// 0.96.7 delta (DLT-ACT-068 / DLT-FEAT-12): channelsettings.retry.control sets a channel's retry policy
// mode. The mode is one of the three named policies.
function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/retry-control-'))));
}

it('the Action ID is registered and accepts only the three named modes', () => {
  const schema = (commandSchemas as any)['channelsettings.retry.control'];
  expect(schema).toBeTruthy();
  expect(schema.safeParse({ id: 'ch1', mode: 'wait_for_me' }).success).toBe(true);
  expect(schema.safeParse({ id: 'ch1', mode: 'retry_then_ask_lead' }).success).toBe(true);
  expect(schema.safeParse({ id: 'ch1', mode: 'retry_forever' }).success).toBe(false);
  expect(schema.safeParse({ mode: 'wait_for_me' }).success).toBe(false);
});

it('stores the chosen retry policy on the channel', async () => {
  const core = workspace();
  const a = await core.execute('agent.create', { name: 'Alpha' });
  const b = await core.execute('agent.create', { name: 'Beta' });
  const channel = await core.execute('channel.save', {
    name: 'retry-room-' + randomUUID().slice(0, 6),
    agentIds: [a.id, b.id],
    leadId: b.id,
    purpose: '',
  });
  await core.execute('channelsettings.retry.control', { id: channel.id, mode: 'retry_then_backup_model' });
  expect(core.require<any>('channels', channel.id).retryPolicy).toBe('retry_then_backup_model');
  core.store.close();
});
