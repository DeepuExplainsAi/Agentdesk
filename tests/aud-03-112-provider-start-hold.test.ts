import { it, expect, afterEach, vi } from 'vitest';
import { spawn } from 'node:child_process';
import { ProviderPool } from '../server/provider-pool';
import { LaunchGate, LaunchBreaker } from '../server/launch-gate';

// Spec file 01 section 7.2 (AUD-03-112): the provider-start hold applies while the provider's launch breaker has
// tripped, so its lanes wait instead of starting another process that will crash.
const posix = process.platform !== 'win32';
const pools: ProviderPool[] = [];
afterEach(async () => {
  for (const pool of pools.splice(0)) pool.close();
  await new Promise((r) => setTimeout(r, 100));
});

it('a provider whose launch breaker has tripped reports it; another provider does not', async () => {
  const breaker = new LaunchBreaker();
  const pool = new ProviderPool({
    spawn: () => spawn(process.execPath, ['-e', 'process.exit(1)'], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix }),
    group: posix,
    baseMs: 5,
    maxMs: 10,
    maxRestarts: 10,
    launch: { gate: new LaunchGate(2), breakerFor: () => breaker },
  });
  pools.push(pool);
  expect(pool.launchTripped('x')).toBe(false);
  await expect(pool.run('x', {}, () => {})).rejects.toThrow();
  await vi.waitFor(() => expect(pool.launchTripped('x')).toBe(true), { timeout: 5000 });
  expect(pool.launchTripped('other')).toBe(false);
});
