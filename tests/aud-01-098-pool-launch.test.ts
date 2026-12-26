import { it, expect, afterEach, vi } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';
import { LaunchGate, LaunchBreaker } from '../server/launch-gate';

// Spec file 01 row 98 (AUD-01-098): cold provider launches pass the launch gate, and a provider that crashes
// quickly three times trips the breaker and stops restarting.
const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/pool-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(async () => {
  for (const pool of pools.splice(0)) pool.close();
  await new Promise((r) => setTimeout(r, 100));
});

it('with one launch permit, the second cold launch starts only after the first child is spawned', async () => {
  const order: string[] = [];
  const pool = new ProviderPool({
    spawn: (key: string) => {
      order.push(`spawn:${key}`);
      const child = spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix });
      child.once('spawn', () => order.push(`up:${key}`));
      return child;
    },
    group: posix,
    launch: { gate: new LaunchGate(1), breakerFor: () => new LaunchBreaker() },
  });
  pools.push(pool);
  await Promise.all([pool.run('a', { mode: 'ok' }, () => {}), pool.run('b', { mode: 'ok' }, () => {})]);
  expect(order.slice(0, 3)).toEqual(['spawn:a', 'up:a', 'spawn:b']);
});

it('three quick crashes trip the breaker: the slot fails and no further process is spawned', async () => {
  let spawned = 0;
  const breaker = new LaunchBreaker();
  const pool = new ProviderPool({
    spawn: () => {
      spawned += 1;
      return spawn(process.execPath, ['-e', 'process.exit(1)'], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix });
    },
    group: posix,
    baseMs: 5,
    maxMs: 10,
    maxRestarts: 10,
    launch: { gate: new LaunchGate(2), breakerFor: () => breaker },
  });
  pools.push(pool);
  await expect(pool.run('x', {}, () => {})).rejects.toThrow();
  await vi.waitFor(() => expect(pool.health().find((h) => h.key === 'x')?.state).toBe('failed'), { timeout: 5000 });
  expect(breaker.tripped()).toBe(true);
  expect(spawned).toBe(3);
  await new Promise((r) => setTimeout(r, 150));
  expect(spawned).toBe(3);
  await expect(pool.run('x', {}, () => {})).rejects.toThrow(/failed/i);
});

it('a tripped breaker is per provider key: another key still launches and runs', async () => {
  const pool = new ProviderPool({
    spawn: (key: string) =>
      key === 'bad'
        ? spawn(process.execPath, ['-e', 'process.exit(1)'], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix })
        : spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix }),
    group: posix,
    baseMs: 5,
    maxMs: 10,
    maxRestarts: 10,
    launch: { gate: new LaunchGate(2), breakerFor: () => new LaunchBreaker() },
  });
  pools.push(pool);
  await expect(pool.run('bad', {}, () => {})).rejects.toThrow();
  await vi.waitFor(() => expect(pool.health().find((h) => h.key === 'bad')?.state).toBe('failed'), { timeout: 5000 });
  await pool.run('good', { mode: 'ok' }, () => {});
  expect(pool.health().find((h) => h.key === 'good')?.state).not.toBe('failed');
});
