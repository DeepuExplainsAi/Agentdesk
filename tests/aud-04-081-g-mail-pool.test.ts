import { it, expect } from 'vitest';
import { MailPool } from '../server/mail-pool';

// Spec file 04, row 185: the pool uses the policy functions for idle eviction, growth freeze and throttle notices.
function fixture(max = 2, protocol: 'imap' | 'smtp' = 'imap') {
  let now = 0;
  let opened = 0;
  let failNext = false;
  const closed: number[] = [];
  const notices: any[] = [];
  const pool = new MailPool<{ n: number }>({
    protocol,
    max,
    now: () => now,
    open: async () => {
      if (failNext) {
        failNext = false;
        throw new Error('connect refused');
      }
      return { n: ++opened };
    },
    close: (c) => closed.push(c.n),
    onThrottle: (notice) => notices.push(notice),
  });
  return {
    pool,
    closed,
    notices,
    opened: () => opened,
    at: (t: number) => (now = t),
    failNext: () => (failNext = true),
  };
}

it('reuses an idle spare instead of opening a new client', async () => {
  const f = fixture();
  const a = await f.pool.acquire();
  a.release();
  const b = await f.pool.acquire();
  expect(b.client.n).toBe(1);
  expect(f.opened()).toBe(1);
});

it('evicts an idle IMAP spare only strictly past 90000 ms and never one in use', async () => {
  const f = fixture();
  const a = await f.pool.acquire();
  a.release();
  f.at(90000);
  f.pool.sweep();
  expect(f.closed).toEqual([]);
  f.at(90001);
  f.pool.sweep();
  expect(f.closed).toEqual([1]);
  expect(f.pool.size()).toBe(0);
  const b = await f.pool.acquire();
  f.at(500000);
  f.pool.sweep();
  expect(f.closed).toEqual([1]);
  b.release();
});

it('evicts an idle SMTP spare after 60000 ms', async () => {
  const f = fixture(2, 'smtp');
  const a = await f.pool.acquire();
  a.release();
  f.at(60001);
  f.pool.sweep();
  expect(f.closed).toEqual([1]);
});

it('does not grow again for 120000 ms after a failed open', async () => {
  const f = fixture();
  f.failNext();
  await expect(f.pool.acquire()).rejects.toThrow('connect refused');
  f.at(120000);
  await expect(f.pool.acquire()).rejects.toThrow(/cooling down/);
  expect(f.opened()).toBe(0);
  f.at(120001);
  const ok = await f.pool.acquire();
  expect(ok.client.n).toBe(1);
});

it('gives each queued waiter one throttled notice with the retry delay, and refuses a negative delay', async () => {
  const f = fixture(1);
  const held = await f.pool.acquire();
  const w1 = f.pool.acquire();
  const w2 = f.pool.acquire();
  f.pool.throttle(30000);
  expect(f.notices).toEqual([
    { waiterId: expect.any(String), code: 'throttled', retryAfterMs: 30000 },
    { waiterId: expect.any(String), code: 'throttled', retryAfterMs: 30000 },
  ]);
  expect(f.notices[0].waiterId).not.toBe(f.notices[1].waiterId);
  expect(() => f.pool.throttle(-1)).toThrow();
  held.release();
  const got1 = await w1;
  expect(got1.client.n).toBe(1);
  got1.release();
  const got2 = await w2;
  expect(got2.client.n).toBe(1);
  got2.release();
});
