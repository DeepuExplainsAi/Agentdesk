import { it, expect } from 'vitest';
import { AccountRenewal, type Account } from '../server/account-renewal';
import { OAUTH_TIMINGS } from '../server/oauth-refresh';

// Spec file 01 row 101 (AUD-01-101): account renewal reads its refresh-ahead window from OAUTH_TIMINGS. The window
// is injectable so the timing is pinned by a test (the 60000 literal in account-renewal.ts is replaced).
function setup(expiresAt: number, now: number, timings?: { refreshAheadMs: number }) {
  const tokens = new Map<string, string>([['mcp-refresh-acc', 'r1']]);
  let account: Account = { id: 'acc', expiresAt, signInNeeded: false, tokenUrl: 'http://fixture/token', clientId: 'fixture' } as Account;
  let calls = 0;
  const renewal = new AccountRenewal({
    get: () => account,
    save: (next: any) => {
      account = next;
    },
    vault: { get: (k: string) => tokens.get(k), set: (k: string, v: string) => tokens.set(k, v), remove: (k: string) => tokens.delete(k) } as any,
    transport: () => {
      calls += 1;
      return Promise.reject(new Error('offline'));
    },
    now: () => now,
    ...(timings ? { timings } : {}),
  } as any);
  return { renewal, calls: () => calls };
}

it('the default window is OAUTH_TIMINGS.refreshAheadMs (60000)', () => {
  expect(OAUTH_TIMINGS.refreshAheadMs).toBe(60000);
  const now = 1_000_000;
  const later = setup(now + 60001, now);
  return later.renewal.beforeUse('acc').then((outcome) => {
    expect(outcome).toBeUndefined();
    expect(later.calls()).toBe(0);
    const soon = setup(now + 59999, now);
    return soon.renewal.beforeUse('acc').then((o) => {
      expect(o).toBeDefined();
      expect(soon.calls()).toBe(1);
    });
  });
});

it('an injected refreshAheadMs changes the window: a 30 s expiry renews with 60 s and not with 5 s', async () => {
  const now = 2_000_000;
  const wide = setup(now + 30000, now, { refreshAheadMs: 60000 });
  expect(await wide.renewal.beforeUse('acc')).toBeDefined();
  expect(wide.calls()).toBe(1);
  const narrow = setup(now + 30000, now, { refreshAheadMs: 5000 });
  expect(await narrow.renewal.beforeUse('acc')).toBeUndefined();
  expect(narrow.calls()).toBe(0);
});
