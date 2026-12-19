import { it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';

// After an explicit error event (or a consumer error) the child may still be writing the old turn.
// That child must be retired: the request after the failure runs on a fresh child, never on the
// stream that produced the failed turn.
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

it('the request after an error event runs on a fresh child, not the failed stream', async () => {
  const pool = make();
  // Warm-up: the fixture answers with its own pid, so the child identity is visible.
  const warm: string[] = [];
  await pool.run('k', { mode: 'ok' }, (e) => warm.push(String(e.text ?? '')));
  const firstPid = warm.find((t) => /^\d+$/.test(t));
  expect(firstPid).toBeDefined();

  const failed = pool.run('k', { mode: 'error-no-end' }, (e) => {
    if (e.type === 'error') throw new Error('consumer refused the error event');
  });
  await expect(failed).rejects.toThrow();

  const seen: string[] = [];
  await pool.run('k', { mode: 'ok' }, (e) => seen.push(String(e.text ?? e.type)));
  const nextPid = seen.find((t) => /^\d+$/.test(t));
  expect(nextPid).toBeDefined();
  expect(nextPid).not.toBe(firstPid);
  expect(seen).not.toContain('stale');
});
