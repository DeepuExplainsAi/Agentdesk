import { it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';

// After an explicit error event (or a consumer error) the child may still be writing the old turn.
// The next request must not read that output: the child is retired and a fresh one serves it.
const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/pool-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(() => {
  for (const pool of pools.splice(0)) pool.close();
});

function make() {
  const pool = new ProviderPool({
    spawn: () =>
      spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix }),
    group: posix,
    baseMs: 50,
    maxMs: 200,
  });
  pools.push(pool);
  return pool;
}

it('the request after an error event never receives the failed turn output', async () => {
  const pool = make();
  const failed = pool.run('k', { mode: 'error-no-end' }, (e) => {
    if (e.type === 'error') throw new Error('consumer refused the error event');
  });
  await expect(failed).rejects.toThrow();
  await new Promise((r) => setTimeout(r, 300));
  const seen: string[] = [];
  await pool.run('k', { mode: 'ok' }, (e) => seen.push(String(e.text ?? e.type)));
  expect(seen).not.toContain('stale');
  expect(seen.some((t) => /^\d+$/.test(t))).toBe(true);
});
