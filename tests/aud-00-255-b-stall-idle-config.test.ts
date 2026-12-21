import { it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';
import { providerTiming, PROVIDER_TURN_STALL_MS, PROVIDER_IDLE_INTERVAL_MS } from '../server/provider-timing';

// Spec file 00 row 255 (AUD-00-255). Recorded values: turn stall deadline 300 seconds, idle process
// interval 600 seconds. Both come from config (AGENTDESK_PROVIDER_STALL_SECONDS and
// AGENTDESK_PROVIDER_IDLE_SECONDS) with these defaults.
const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/pool-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(() => {
  for (const pool of pools.splice(0)) pool.close();
});
const make = (opts: Partial<ConstructorParameters<typeof ProviderPool>[0]> = {}) => {
  const pool = new ProviderPool({
    spawn: () => spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix }),
    group: posix,
    baseMs: 50,
    maxMs: 200,
    ...opts,
  });
  pools.push(pool);
  return pool;
};

it('defaults are 300 seconds for a turn stall and 600 seconds for idle', () => {
  expect(PROVIDER_TURN_STALL_MS).toBe(300000);
  expect(PROVIDER_IDLE_INTERVAL_MS).toBe(600000);
  expect(providerTiming({})).toEqual({ stallMs: 300000, idleMs: 600000 });
});

it('reads both values from config and refuses a non-positive or non-numeric value', () => {
  expect(providerTiming({ AGENTDESK_PROVIDER_STALL_SECONDS: '45', AGENTDESK_PROVIDER_IDLE_SECONDS: '90' })).toEqual({
    stallMs: 45000,
    idleMs: 90000,
  });
  expect(() => providerTiming({ AGENTDESK_PROVIDER_STALL_SECONDS: '0' })).toThrow('AGENTDESK_PROVIDER_STALL_SECONDS');
  expect(() => providerTiming({ AGENTDESK_PROVIDER_IDLE_SECONDS: 'soon' })).toThrow('AGENTDESK_PROVIDER_IDLE_SECONDS');
});

it('a turn with no progress past the stall deadline fails and retires the silent process', async () => {
  const pool = make({ stallMs: 200 });
  const started = Date.now();
  await expect(pool.run('silent', { mode: 'hang' }, () => {})).rejects.toThrow(/stall/i);
  expect(Date.now() - started).toBeGreaterThanOrEqual(190);
  // The retired child exits asynchronously: wait for it, then the process must be gone.
  await new Promise((r) => setTimeout(r, 300));
  const pid = pool.health().find((h) => h.key === 'silent')?.pid as number | undefined;
  if (pid !== undefined) expect(() => process.kill(pid, 0)).toThrow();
});

it('progress events keep a slow turn alive past the stall deadline', async () => {
  const pool = make({ stallMs: 300 });
  const lines: any[] = [];
  // About 800 ms of run time against a 300 ms deadline: the progress lines every 100 ms reset it.
  await pool.run('steady', { mode: 'slow-progress' }, (e) => lines.push(e));
  expect(lines.length).toBe(8);
});

it('the idle interval comes from options (default 600 seconds)', async () => {
  let t = 1000;
  const pool = make({ idleMs: 5000, now: () => t });
  await pool.run('idle', { mode: 'ok' }, () => {});
  t = 1000 + 5000;
  expect(await pool.reclaimIdle()).toEqual([]);
  t = 1000 + 5001;
  expect(await pool.reclaimIdle()).toEqual(['idle']);
});
