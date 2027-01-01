import { it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';

// Batch 25 B2: a request waiting for a retired child to exit must honour a cancel that arrives while it waits.
const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/pool-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(() => {
  for (const pool of pools.splice(0)) pool.close();
});

it('a request waiting on a retired child is cancelled, not resolved from a stale boundary', async () => {
  const pool = new ProviderPool({
    spawn: () =>
      spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix }),
    group: posix,
    baseMs: 20,
    maxMs: 40,
  });
  pools.push(pool);
  // The first request's consumer throws: its child is retired and is still closing.
  await expect(
    pool.run('exit', { mode: 'error-no-end' }, () => {
      throw new Error('consumer failed');
    }),
  ).rejects.toThrow('consumer failed');
  // The second request waits for the retired child's exit; it is cancelled while it waits.
  const controller = new AbortController();
  const events: any[] = [];
  const waiting = pool.run('exit', { mode: 'ok' }, (e) => events.push(e), controller.signal);
  // A few microtask turns: the request passes the queue and waits on the retired child's exit, which is a later event.
  for (let i = 0; i < 10; i++) await null;
  controller.abort();
  await expect(waiting).rejects.toThrow('Turn cancelled');
  expect(events.filter((e) => e.type === 'turn.end')).toHaveLength(0);
});
