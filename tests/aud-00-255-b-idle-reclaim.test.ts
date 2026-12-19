import { it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';
import { RECLAIM_SWEEP_MS } from '../server/idle-reclaim';


// Spec file 00 row 255 (AUD-00-255) with the provider idle interval from spec file 01 row 303 (600,000 ms):
// a provider process unused for longer than the interval is stopped; a running turn is never reclaimed.
const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/pool-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(() => {
  for (const pool of pools.splice(0)) pool.close();
});

it('stops a provider process only strictly past the 600,000 ms idle interval, and never a busy one', async () => {
  let t = 1000;
  const pool = new ProviderPool({
    spawn: () => spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix }),
    group: posix,
    baseMs: 50,
    maxMs: 200,
    now: () => t,
  });
  pools.push(pool);

  await pool.run('k', { mode: 'ok' }, () => {});
  const pid = pool.health().find((h) => h.key === 'k')?.pid as number;
  expect(typeof pid).toBe('number');

  t = 1000 + 600000;
  expect(await pool.reclaimIdle()).toEqual([]);
  t = 1000 + 600001;
  expect(await pool.reclaimIdle()).toEqual(['k']);
  expect(() => process.kill(pid, 0)).toThrow();
});

it('never reclaims a process while its turn is running', async () => {
  let t = 1000;
  const pool = new ProviderPool({
    spawn: () => spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix }),
    group: posix,
    baseMs: 50,
    maxMs: 200,
    now: () => t,
  });
  pools.push(pool);
  void pool.run('busy', { mode: 'hang' }, () => {}).catch(() => {});
  await new Promise((r) => setTimeout(r, 300));
  t = 1000 + 900000;
  expect(await pool.reclaimIdle()).toEqual([]);
});

it('uses the 60,000 ms sweep constant', () => {
  expect(RECLAIM_SWEEP_MS).toBe(60000);
});

it('sweeps for idle processes on the sweep interval and stops the sweep on request', async () => {
  let t = 1000;
  const pool = new ProviderPool({
    spawn: () => spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix }),
    group: posix,
    baseMs: 50,
    maxMs: 200,
    now: () => t,
  });
  pools.push(pool);
  await pool.run('sweep', { mode: 'ok' }, () => {});
  const pid = pool.health().find((h) => h.key === 'sweep')?.pid as number;
  const stop = pool.startIdleSweep(20);
  t = 1000 + 600001;
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0);
    } catch {
      break;
    }
    await new Promise((r) => setTimeout(r, 20));
  }
  expect(() => process.kill(pid, 0)).toThrow();
  stop();
});
