import { it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';
import { providerTiming } from '../server/provider-timing';

// Spec file 00 row 255 (AUD-00-255), wiring proof: the stall deadline read from
// AGENTDESK_PROVIDER_STALL_SECONDS reaches the pool, and a silent provider turn fails at that deadline.
const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/pool-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(() => {
  for (const pool of pools.splice(0)) pool.close();
});

it('fails a silent turn at the configured stall deadline, not the 300 s default', async () => {
  const timing = providerTiming({ AGENTDESK_PROVIDER_STALL_SECONDS: '1' });
  expect(timing.stallMs).toBe(1000);
  const pool = new ProviderPool({
    ...timing,
    spawn: () => spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'], detached: posix }),
    group: posix,
    baseMs: 50,
    maxMs: 200,
  });
  pools.push(pool);
  const started = Date.now();
  await expect(pool.run('stall', { mode: 'hang' }, () => {})).rejects.toThrow(/stall deadline/);
  const elapsed = Date.now() - started;
  expect(elapsed).toBeGreaterThanOrEqual(900);
  expect(elapsed).toBeLessThan(10_000);
}, 20_000);
