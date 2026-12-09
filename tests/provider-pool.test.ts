import { it, expect, afterEach } from 'vitest';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { ProviderPool, type PoolHealth } from '../server/provider-pool';

const fixture = join(process.cwd(), 'tests/fixtures/persistent-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(() => {
  while (pools.length) pools.pop()!.close();
});
function pool(onHealth: (h: PoolHealth) => void = () => {}) {
  const made = new ProviderPool({
    baseMs: 20,
    maxMs: 80,
    healthyAfterMs: 60_000,
    spawn: () => spawn(process.execPath, [fixture], { stdio: ['pipe', 'pipe', 'pipe'] }),
    onHealth,
  });
  pools.push(made);
  return made;
}
const waitFor = async (check: () => boolean, ms = 5000) => {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('timeout');
    await new Promise((r) => setTimeout(r, 10));
  }
};

it('two turns on one provider reuse the same process (pid unchanged)', async () => {
  const p = pool();
  const first = await p.run('demo', { prompt: 'one' }, () => {});
  const second = await p.run('demo', { prompt: 'two' }, () => {});
  expect(first.pid).toBeGreaterThan(0);
  expect(second.pid).toBe(first.pid);
  expect(p.health().find((h) => h.key === 'demo')?.state).toBe('ready');
});

it('a crash mid-turn fails that turn, restarts after backoff, and writes health states', async () => {
  const seen: PoolHealth[] = [];
  const p = pool((h) => seen.push({ ...h }));
  const before = await p.run('demo', { prompt: 'warm' }, () => {});
  await expect(p.run('demo', { crash: true }, () => {})).rejects.toThrow(
    'Provider exited during the turn',
  );
  expect(p.health().find((h) => h.key === 'demo')?.state).toBe('restarting');
  await waitFor(() => p.health().find((h) => h.key === 'demo')?.state === 'ready');
  const after = await p.run('demo', { prompt: 'again' }, () => {});
  expect(after.pid).not.toBe(before.pid);
  const states = seen.filter((h) => h.key === 'demo').map((h) => h.state);
  expect(states).toEqual(expect.arrayContaining(['ready', 'restarting']));
  expect(p.health().find((h) => h.key === 'demo')?.restarts).toBe(1);
});

it('repeated crashes wait longer each time (backoff grows, capped)', async () => {
  const p = pool();
  await p.run('demo', { prompt: 'warm' }, () => {});
  const delays: number[] = [];
  for (let i = 0; i < 3; i++) {
    await expect(p.run('demo', { crash: true }, () => {})).rejects.toThrow();
    const h = p.health().find((x) => x.key === 'demo')!;
    delays.push(h.backoffMs);
    await waitFor(() => p.health().find((x) => x.key === 'demo')?.state === 'ready');
    await p.run('demo', { prompt: 'warm' }, () => {});
  }
  expect(delays).toEqual([20, 40, 80]);
});
