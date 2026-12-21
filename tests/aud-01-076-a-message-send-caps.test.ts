import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { commandSchemas } from '../shared/contracts';
import { readFileSync } from 'node:fs';

// Spec file 01, row 76 (AUD-01-076): up to 10 attachments per message; a repeated client message id
// returns the first delivery instead of queuing another.
const attachment = { name: 'note.txt', size: 1, content: 'data:text/plain;base64,YQ==' };
const send = (commandSchemas as any)['message.send'];
const base = { agentId: 'a1', clientMessageId: 'm1', text: 'hi' };

it('accepts 10 attachments and refuses 11', () => {
  const ten = Array.from({ length: 10 }, (_, i) => ({ ...attachment, name: `note-${i}.txt` }));
  expect(send.safeParse({ ...base, attachments: ten }).success).toBe(true);
  expect(send.safeParse({ ...base, attachments: [...ten, { ...attachment, name: 'extra.txt' }] }).success).toBe(false);
});

let core: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-send-caps-'));
  core = new Core(new Store(dir));
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('a repeated client message id returns the first delivery and queues nothing new', async () => {
  const agent = await core.execute('agent.create', { name: 'Once' });
  const first = await core.execute('message.send', { ...base, agentId: agent.id });
  const again = await core.execute('message.send', { ...base, agentId: agent.id });
  expect(again.id).toBe(first.id);
  const queued = core.snapshot().deliveries.filter((d: any) => d.clientMessageId === 'm1');
  expect(queued.length).toBe(1);
});

it('the composer stops adding attachments at 10', () => {
  const src = readFileSync('src/components/Conversation.tsx', 'utf8');
  expect(src).toContain('attachments().length >= 10');
  expect(src).not.toContain('attachments().length >= 5');
});
