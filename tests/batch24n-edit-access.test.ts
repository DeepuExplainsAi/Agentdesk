import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Auth, AccessError, type Identity } from '../server/auth';
import { Store } from '../server/db';
import { Core } from '../server/core';

let core: Core, auth: Auth, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-edit-access-'));
  core = new Core(new Store(dir));
  auth = new Auth(core, 'host-only-token');
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('editing a message to mention a channel member needs access to that member too', async () => {
  const allowed = await core.execute('agent.create', { name: 'Allowed' });
  const hidden = await core.execute('agent.create', { name: 'Hidden helper' });
  const shared = await core.execute('channel.save', {
    name: 'shared-room',
    agentIds: [allowed.id, hidden.id],
    leadId: allowed.id,
    purpose: '',
  });
  const sent = await core.execute('message.send', {
    agentId: allowed.id,
    conversationId: shared.id,
    text: 'Hello team',
    clientMessageId: 'seed-shared',
  });
  // A member who can chat with one agent in the channel and only view the other.
  const member = {
    id: 'member-1',
    email: 'member@example.test',
    role: 'member',
    agentIds: [allowed.id],
    agentAccess: { [allowed.id]: 'chat', [hidden.id]: 'view' },
  } as Identity;
  // The reference: a plain send into the same channel is refused for the view-only member.
  expect(() =>
    auth.authorize(member, 'message.send', {
      agentId: allowed.id,
      conversationId: shared.id,
      text: `@${hidden.name} please answer`,
      clientMessageId: 'send-mention',
    }),
  ).toThrow(AccessError);

  expect(() =>
    auth.authorize(member, 'message.edit', {
      id: sent.id,
      text: `@${hidden.name} please answer`,
      clientMessageId: 'edit-mention',
    }),
  ).toThrow(AccessError);

  // Control: a channel the member can fully use still allows the edit.
  const own = await core.execute('channel.save', {
    name: 'own-room',
    agentIds: [allowed.id],
    leadId: allowed.id,
    purpose: '',
  });
  const ownMessage = await core.execute('message.send', {
    agentId: allowed.id,
    conversationId: own.id,
    text: 'Own room',
    clientMessageId: 'seed-own',
  });
  expect(() =>
    auth.authorize(member, 'message.edit', {
      id: ownMessage.id,
      text: 'Still my own room',
      clientMessageId: 'edit-own',
    }),
  ).not.toThrow();
});
