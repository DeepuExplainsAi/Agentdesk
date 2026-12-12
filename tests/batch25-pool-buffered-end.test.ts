import { it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';

// Batch 25 B3: once a turn is cancelled, a turn end already buffered behind it must not resolve the turn.
const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/pool-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(() => {
  for (const pool of pools.splice(0)) pool.close();
});

it('a cancelled turn rejects even when its turn end was already buffered', async () => {
  const pool = new ProviderPool({
    spawn: () =>
      spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix }),
    group: posix,
    baseMs: 20,
    maxMs: 40,
  });
  pools.push(pool);
  const controller = new AbortController();
  const outcome = pool.run(
    'buffered',
    { mode: 'burst' },
    (event) => {
      // Cancel while handling the delta: the turn end in the same chunk is still to be handled.
      if (event.type === 'delta') controller.abort();
    },
    controller.signal,
  );
  await expect(outcome).rejects.toThrow('Turn cancelled');
});
