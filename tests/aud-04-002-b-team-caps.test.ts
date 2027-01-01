import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { Auth, AccessError, type Identity } from '../server/auth';
import { Store } from '../server/db';
import { Core } from '../server/core';

// Spec file 04, section 4 (Membership and Team Caps): up to 100 members per team server; up to 10
// concurrent sessions tracked per member.
let core: Core, auth: Auth, dir: string;
const owner = {
  id: 'owner-team',
  email: 'owner@example.test',
  role: 'owner',
  agentIds: [],
  agentAccess: {},
  local: true,
} as unknown as Identity;
const password = 'fixture-password-123!';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-team-caps-'));
  core = new Core(new Store(dir));
  auth = new Auth(core, 'host-only-token');
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

function fakeReq(cookie = '') {
  return {
    get: (name: string) =>
      name.toLowerCase() === 'cookie' ? cookie : name.toLowerCase() === 'user-agent' ? 'test' : undefined,
    secure: false,
    body: {},
  } as any;
}
function fakeRes() {
  const out: { token?: string } = {};
  const res: any = {
    locals: {},
    cookie: (_name: string, token: string) => {
      out.token = token;
    },
    clearCookie: () => undefined,
    json: () => res,
    status: () => res,
  };
  return { res, out };
}
function seedUsers(count: number) {
  for (let i = 0; i < count; i++)
    auth.save({
      id: `member-${i}`,
      email: `member${i}@example.test`,
      password: 'x',
      role: 'member',
      agentIds: [],
      agentAccess: {},
      disabled: false,
      createdAt: Date.now(),
    } as any);
}
function sessionsFor(userId: string) {
  return core.store.db
    .prepare('SELECT data FROM auth_sessions')
    .all()
    .map((row: any) => JSON.parse(row.data))
    .filter((s: any) => s.userId === userId);
}

it('refuses an invitation acceptance that would make the 101st member', async () => {
  seedUsers(100);
  const { token } = auth.team(owner, 'invite', {
    email: 'joiner@example.test',
    role: 'member',
    agentIds: [],
    hours: 24,
  }) as any;
  const { res } = fakeRes();
  const req = fakeReq();
  req.body = { token, email: 'joiner@example.test', password };
  await expect(auth.route('accept', req, res)).rejects.toThrow(AccessError);
  expect(auth.users().length).toBe(100);
});

it('allows acceptance as the 100th member', async () => {
  seedUsers(99);
  const { token } = auth.team(owner, 'invite', {
    email: 'joiner@example.test',
    role: 'member',
    agentIds: [],
    hours: 24,
  }) as any;
  const { res } = fakeRes();
  const req = fakeReq();
  req.body = { token, email: 'joiner@example.test', password };
  await auth.route('accept', req, res);
  expect(auth.users().length).toBe(100);
});

it('keeps at most 10 sessions per member and drops the oldest on the 11th', () => {
  auth.save({
    id: 'busy-user',
    email: 'busy@example.test',
    password: 'x',
    role: 'member',
    agentIds: [],
    agentAccess: {},
    disabled: false,
    createdAt: Date.now(),
  } as any);
  const user = auth.user('busy-user')!;
  const tokens: string[] = [];
  for (let i = 0; i < 10; i++) {
    const { res, out } = fakeRes();
    auth.issue(fakeReq(), res, user);
    tokens.push(out.token!);
  }
  expect(sessionsFor('busy-user').length).toBe(10);
  const { res, out } = fakeRes();
  auth.issue(fakeReq(), res, user);
  expect(out.token).toBeTruthy();
  expect(sessionsFor('busy-user').length).toBe(10);
  // The first session was dropped; the tenth and the new one remain.
  const remaining = sessionsFor('busy-user').map((s: any) => s.id);
  expect(remaining).not.toContain(createHash('sha256').update(tokens[0]).digest('hex'));
});
