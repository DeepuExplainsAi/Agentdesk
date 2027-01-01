import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Auth, AccessError, passwordHash } from '../server/auth';
import { Store } from '../server/db';
import { Core } from '../server/core';

// Spec file 01, section 6.1 row 1: sign-in failures are limited per IP address (5 failures in 15 minutes). The
// address is the socket address, never a forwarded header, so a header cannot clear or spoof the limit.
let core: Core, auth: Auth, dir: string;
const good = 'correct-horse-battery-1!';
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-sign-in-ip-'));
  core = new Core(new Store(dir));
  auth = new Auth(core, 'host-only-token');
  auth.save({
    id: 'owner-1',
    email: 'owner@example.test',
    password: await passwordHash(good),
    role: 'owner',
    agentIds: [],
    agentAccess: {},
    disabled: false,
    createdAt: Date.now(),
  } as any);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

function reqFrom(ip: string, password: string) {
  return {
    get: (n: string) => (n.toLowerCase() === 'user-agent' ? 'test' : n.toLowerCase() === 'x-forwarded-for' ? '10.9.9.9' : ''),
    secure: false,
    socket: { remoteAddress: ip },
    body: { email: 'owner@example.test', password },
  } as any;
}
function resFake() {
  const res: any = { locals: {}, cookie: () => undefined, clearCookie: () => undefined, json: () => res, status: () => res };
  return res;
}
async function login(ip: string, password: string): Promise<'ok' | string> {
  try {
    await auth.route('login', reqFrom(ip, password), resFake());
    return 'ok';
  } catch (e) {
    return (e as Error).message;
  }
}

it('blocks an address after 5 failures, even with the right password', async () => {
  for (let i = 0; i < 5; i++) expect(await login('203.0.113.7', 'wrong-password-1!')).toMatch(/incorrect/i);
  expect(await login('203.0.113.7', good)).toMatch(/Too many failed sign-ins from this address/);
});

it('another address is not affected by the block', async () => {
  for (let i = 0; i < 5; i++) await login('203.0.113.7', 'wrong-password-1!');
  expect(await login('198.51.100.2', good)).toBe('ok');
});

it('a forwarded header does not lift the block', async () => {
  for (let i = 0; i < 5; i++) await login('203.0.113.7', 'wrong-password-1!');
  expect(await login('203.0.113.7', good)).toMatch(/Too many failed sign-ins from this address/);
});

it('a success clears the address record', async () => {
  for (let i = 0; i < 4; i++) await login('203.0.113.8', 'wrong-password-1!');
  expect(await login('203.0.113.8', good)).toBe('ok');
  for (let i = 0; i < 4; i++) await login('203.0.113.8', 'wrong-password-1!');
  expect(await login('203.0.113.8', good)).toBe('ok');
});
