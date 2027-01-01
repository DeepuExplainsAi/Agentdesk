import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Auth, AccessError, type Identity } from '../server/auth';
import { Store } from '../server/db';
import { Core } from '../server/core';

// Spec file 04, section 4 (Membership and Team Caps): up to 100 members per team server. Boundary: the 100th member
// is accepted, the 101st is refused. Cap check is in the invitation accept path (server/auth.ts).
let core: Core, auth: Auth, dir: string;
const owner = { id: 'owner-team', email: 'owner@example.test', role: 'owner', agentIds: [], agentAccess: {}, local: true } as unknown as Identity;
const password = 'fixture-password-123!';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-member-cap-'));
  core = new Core(new Store(dir));
  auth = new Auth(core, 'host-only-token');
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

function fakeReq() {
  return { get: (n: string) => (n.toLowerCase() === 'user-agent' ? 'test' : ''), secure: false, body: {} } as any;
}
function fakeRes() {
  const res: any = { locals: {}, cookie: () => undefined, clearCookie: () => undefined, json: () => res, status: () => res };
  return res;
}
function seed(count: number) {
  for (let i = 0; i < count; i++)
    auth.save({ id: `member-${i}`, email: `m${i}@example.test`, password: 'x', role: 'member', agentIds: [], agentAccess: {}, disabled: false, createdAt: Date.now() } as any);
}
function inviteToken() {
  return (auth.team(owner, 'invite', { email: 'joiner@example.test', role: 'member', agentIds: [], hours: 24 }) as any).token as string;
}

it('the 100th member is accepted', async () => {
  seed(99);
  const req = fakeReq();
  req.body = { token: inviteToken(), email: 'joiner@example.test', password };
  await auth.route('accept', req, fakeRes());
  expect(auth.users().length).toBe(100);
});

it('the 101st member is refused and no user is written', async () => {
  seed(100);
  const req = fakeReq();
  req.body = { token: inviteToken(), email: 'joiner@example.test', password };
  await expect(auth.route('accept', req, fakeRes())).rejects.toThrow(AccessError);
  expect(auth.users().length).toBe(100);
});
