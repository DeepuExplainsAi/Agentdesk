import { it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';

// Batch 25 B1: a turn that waits behind crash cleanup must honour its cancellation signal.
const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/pool-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(() => {
  for (const pool of pools.splice(0)) pool.close();
});

async function waitFor(check: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('condition not reached');
    await new Promise((r) => setTimeout(r, 5));
  }
}

it.skipIf(!posix)('a turn waiting on crash cleanup stops when it is cancelled', async () => {
  let spawned = 0;
  const pool = new ProviderPool({
    spawn: () => {
      spawned++;
      return spawn(process.execPath, [fixture], {
        stdio: ['pipe', 'pipe', 'pipe'],
        detached: true,
      });
    },
    group: true,
    baseMs: 20,
    maxMs: 40,
  });
  pools.push(pool);
  // Hold the crashed child's group cleanup open, so the restart waits on it.
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  (pool as any).clearGroup = () => gate;
  await expect(pool.run('cleanup', { mode: 'crash' }, () => {})).rejects.toThrow(
    'Provider exited during the turn',
  );
  const slot = () => (pool as any).slots.get('cleanup');
  await waitFor(() => !!slot().cleanup && !slot().timer);

  const controller = new AbortController();
  const events: any[] = [];
  const pending = pool.run('cleanup', { mode: 'ok' }, (e) => events.push(e), controller.signal);
  // Cancel once the turn has passed the queue and is waiting on cleanup.
  await new Promise((r) => setTimeout(r, 10));
  controller.abort();
  release();
  await expect(pending).rejects.toThrow('Turn cancelled');
  expect(events.some((e) => e.type === 'turn.end' || e.text)).toBe(false);
  expect(spawned).toBeLessThanOrEqual(2);
});
