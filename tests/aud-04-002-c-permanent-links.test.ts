import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Auth, type Identity } from '../server/auth';
import { Store } from '../server/db';
import { Core } from '../server/core';

// Spec file 04, section 4 (Membership and Team Caps): maximum 5 simultaneous permanent invite links.
// Decision (task_plan.md): a permanent link is unbound to an email, never expires, and is revoked by id.
// Revoked links do not count. Permanent links are separate from the 100 active invitations.
let core: Core, auth: Auth, dir: string;
const owner = {
  id: 'owner-links',
  email: 'owner@example.test',
  role: 'owner',
  agentIds: [],
  agentAccess: {},
  local: true,
} as unknown as Identity;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-perm-link-'));
  core = new Core(new Store(dir));
  auth = new Auth(core, 'host-only-token');
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('allows five simultaneous permanent links and refuses the sixth', () => {
  for (let i = 0; i < 5; i++) auth.team(owner, 'permanentLink', { role: 'member' });
  expect(() => auth.team(owner, 'permanentLink', { role: 'member' })).toThrow(/permanent.*limit/i);
});

it('frees a slot when one permanent link is revoked', () => {
  const made = [] as { id: string }[];
  for (let i = 0; i < 5; i++) made.push(auth.team(owner, 'permanentLink', { role: 'member' }) as any);
  auth.team(owner, 'revokePermanentLink', { id: made[0].id });
  expect(() => auth.team(owner, 'permanentLink', { role: 'member' })).not.toThrow();
  expect(() => auth.team(owner, 'permanentLink', { role: 'member' })).toThrow(/permanent.*limit/i);
});

it('does not count permanent links toward the 100 active invitations', () => {
  for (let i = 0; i < 5; i++) auth.team(owner, 'permanentLink', { role: 'member' });
  for (let i = 0; i < 100; i++)
    core.store.put('authInvites', {
      id: `seed-${i}`,
      email: `s${i}@example.test`,
      role: 'member',
      agentIds: [],
      expiresAt: Date.now() + 3600000,
      used: false,
    });
  expect(() =>
    auth.team(owner, 'invite', { email: 'new@example.test', role: 'member', agentIds: [], hours: 24 }),
  ).toThrow(/invitation limit/i);
});
