import { it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';

// A timed-out persistent turn cancels its own request, never the provider key: a queued request
// is removed without running, and an in-flight one rejects only after its child is gone.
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

const within = (p: Promise<unknown>, ms: number) =>
  Promise.race([
    p.then(
      () => 'resolved',
      () => 'rejected',
    ),
    new Promise((r) => setTimeout(() => r('still pending'), ms)),
  ]);

it('a queued request cancelled by its own signal is removed and never runs', async () => {
  const pool = make();
  const seen: string[] = [];
  const first = pool.run('k', { mode: 'hang' }, () => {});
  const ctl = new AbortController();
  const second = pool.run('k', { mode: 'ok' }, (e) => seen.push(e.text ?? ''), ctl.signal);
  setTimeout(() => ctl.abort(), 50);
  expect(await within(second, 1000)).toBe('rejected');
  // The request ahead of it keeps running; the cancelled one never reached the child.
  expect(seen).toEqual([]);
  expect(await within(first, 100)).toBe('still pending');
});

it('an in-flight request cancelled by its signal rejects after its child exits, and the key stays usable', async () => {
  const pool = make();
  const ctl = new AbortController();
  const hung = pool.run('k', { mode: 'hang' }, () => {}, ctl.signal);
  setTimeout(() => ctl.abort(), 50);
  expect(await within(hung, 3000)).toBe('rejected');
  const seen: string[] = [];
  await pool.run('k', { mode: 'ok' }, (e) => seen.push(e.text ?? ''));
  expect(seen.length).toBeGreaterThan(0);
});
