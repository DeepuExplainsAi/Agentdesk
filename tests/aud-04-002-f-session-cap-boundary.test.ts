import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { Auth, type Identity } from '../server/auth';
import { Store } from '../server/db';
import { Core } from '../server/core';

// Spec file 04, section 4: up to 10 concurrent sessions per member. Boundary: the 10th session is kept; the 11th
// drops the oldest. Each session gets a distinct timestamp so the eviction order is explicit.
let core: Core, auth: Auth, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-session-cap-'));
  core = new Core(new Store(dir));
  auth = new Auth(core, 'host-only-token');
});
afterEach(() => {
  vi.useRealTimers();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

function fakeRes() {
  const out: { token?: string } = {};
  const res: any = { locals: {}, cookie: (_n: string, t: string) => (out.token = t), clearCookie: () => undefined, json: () => res, status: () => res };
  return { res, out };
}
function req() {
  return { get: (n: string) => (n.toLowerCase() === 'user-agent' ? 'test' : ''), secure: false, body: {} } as any;
}
function sessionsFor(userId: string) {
  return (core.store.db.prepare('SELECT data FROM auth_sessions').all() as any[])
    .map((r) => JSON.parse(r.data))
    .filter((s) => s.userId === userId);
}

it('keeps 10 sessions at the cap and drops the oldest on the 11th', () => {
  vi.useFakeTimers();
  const user = { id: 'busy', email: 'busy@example.test', password: 'x', role: 'member', agentIds: [], agentAccess: {}, disabled: false, createdAt: 0 } as any;
  auth.save(user);
  const tokens: string[] = [];
  for (let i = 0; i < 10; i++) {
    vi.setSystemTime(1_000_000 + i * 1000);
    const { res, out } = fakeRes();
    auth.issue(req(), res, auth.user('busy')!);
    tokens.push(out.token!);
  }
  expect(sessionsFor('busy').length).toBe(10);
  vi.setSystemTime(1_000_000 + 10 * 1000);
  const { res } = fakeRes();
  auth.issue(req(), res, auth.user('busy')!);
  const ids = sessionsFor('busy').map((s) => s.id);
  expect(ids.length).toBe(10);
  expect(ids).not.toContain(createHash('sha256').update(tokens[0]).digest('hex'));
  expect(ids).toContain(createHash('sha256').update(tokens[1]).digest('hex'));
});
