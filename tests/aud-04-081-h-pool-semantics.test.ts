import { it, expect } from 'vitest';
import { MailPool } from '../server/mail-pool';

// Spec file 04, row 185 (pool behaviour the mail wiring relies on): a dead idle client is never handed out,
// a broken lease is discarded and a queued waiter gets a fresh client, a login refusal does not freeze growth,
// and a reset retires clients still in use.
function fixture(opts: { max?: number; usable?: (c: { n: number; ok: boolean }) => boolean; freezes?: (e: unknown) => boolean } = {}) {
  let now = 0;
  let opened = 0;
  let failNext: Error | null = null;
  const closed: number[] = [];
  const pool = new MailPool<{ n: number; ok: boolean }>({
    protocol: 'imap',
    max: opts.max ?? 1,
    now: () => now,
    open: async () => {
      if (failNext) {
        const e = failNext;
        failNext = null;
        throw e;
      }
      return { n: ++opened, ok: true };
    },
    close: (c) => closed.push(c.n),
    onThrottle: () => {},
    usable: opts.usable,
    freezes: opts.freezes,
  });
  return { pool, closed, opened: () => opened, failNext: (e: Error) => (failNext = e) };
}

it('does not hand out an idle client the pool reports as unusable; it closes it and opens a fresh one', async () => {
  let alive = true;
  const f = fixture({ usable: (c) => c.ok && alive });
  const a = await f.pool.acquire();
  a.release();
  alive = false;
  const b = await f.pool.acquire();
  expect(b.client.n).toBe(2);
  expect(f.closed).toEqual([1]);
  b.release();
});

it('a broken release discards the client, so the next acquire opens a new one', async () => {
  const f = fixture();
  const a = await f.pool.acquire();
  a.release(true);
  expect(f.closed).toEqual([1]);
  expect(f.pool.size()).toBe(0);
  const b = await f.pool.acquire();
  expect(b.client.n).toBe(2);
  b.release();
});

it('a broken release hands a queued waiter a fresh client instead of stranding it', async () => {
  const f = fixture({ max: 1 });
  const held = await f.pool.acquire();
  const waiting = f.pool.acquire();
  held.release(true);
  const got = await waiting;
  expect(got.client.n).toBe(2);
  expect(f.closed).toEqual([1]);
  got.release();
});

it('a failure the freezes check refuses does not stop the next open', async () => {
  const f = fixture({ freezes: (e) => !(e instanceof Error && e.message.startsWith('login refused')) });
  f.failNext(new Error('login refused: bad password'));
  await expect(f.pool.acquire()).rejects.toThrow('login refused');
  const ok = await f.pool.acquire();
  expect(ok.client.n).toBe(1);
  ok.release();
});

it('reset closes idle clients and retires an in-use client when it is released', async () => {
  const f = fixture({ max: 2 });
  const idle = await f.pool.acquire();
  const busy = await f.pool.acquire();
  idle.release();
  f.pool.reset();
  expect(f.closed).toEqual([1]);
  busy.release();
  expect(f.closed).toEqual([1, 2]);
  expect(f.pool.size()).toBe(0);
  const fresh = await f.pool.acquire();
  expect(fresh.client.n).toBe(3);
  fresh.release();
});
