import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Auth, type Identity } from '../server/auth';
import { Store } from '../server/db';
import { Core } from '../server/core';

// Spec file 04, section 4 (Membership and Team Caps): up to 100 active invitations total.
// An invitation is active when it is unused and not yet expired. Used or expired rows do not count.
let core: Core, auth: Auth, dir: string;
const owner = {
  id: 'owner-cap',
  email: 'owner@example.test',
  role: 'owner',
  agentIds: [],
  agentAccess: {},
  local: true,
} as unknown as Identity;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-invite-cap-'));
  core = new Core(new Store(dir));
  auth = new Auth(core, 'host-only-token');
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

function seedInvites(count: number, extra: Record<string, unknown> = {}) {
  for (let i = 0; i < count; i++)
    core.store.put('authInvites', {
      id: `seed-${Object.keys(extra).length}-${i}-${Math.random()}`,
      email: `seed${i}@example.test`,
      role: 'member',
      agentIds: [],
      expiresAt: Date.now() + 3600000,
      used: false,
      ...extra,
    });
}

it('refuses the 101st active invitation', () => {
  seedInvites(100);
  expect(() =>
    auth.team(owner, 'invite', { email: 'new@example.test', role: 'member', agentIds: [], hours: 24 }),
  ).toThrow(/invitation limit/i);
});

it('allows the 100th active invitation', () => {
  seedInvites(99);
  expect(
    auth.team(owner, 'invite', { email: 'new@example.test', role: 'member', agentIds: [], hours: 24 }),
  ).toHaveProperty('token');
});

it('used and expired invitations do not count toward the limit', () => {
  seedInvites(100, { used: true });
  seedInvites(100, { expiresAt: Date.now() - 1000 });
  expect(
    auth.team(owner, 'invite', { email: 'new@example.test', role: 'member', agentIds: [], hours: 24 }),
  ).toHaveProperty('token');
});
