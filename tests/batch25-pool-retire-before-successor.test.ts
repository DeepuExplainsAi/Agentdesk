import { it, expect, afterEach } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import { ProviderPool } from '../server/provider-pool';

// Review 3: a worker that fails on line-cap overflow or on a stdin write must be retired, and its exit
// awaited, before a successor is admitted. The successor must never be written to the failed child.
const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/pool-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(() => {
  for (const pool of pools.splice(0)) pool.close();
});

function harness(firstChildBroken: (child: ChildProcess) => void) {
  const pids: number[] = [];
  const exited = new Set<number>();
  let spawnedWhileRetiredAlive: boolean | undefined;
  const pool = new ProviderPool({
    spawn: () => {
      const child = spawn(process.execPath, [fixture], {
        stdio: ['pipe', 'pipe', 'pipe'],
        detached: posix,
      });
      child.once('exit', () => exited.add(child.pid!));
      pids.push(child.pid!);
      if (pids.length === 1) firstChildBroken(child);
      if (pids.length === 2 && pids[0] !== undefined)
        spawnedWhileRetiredAlive = !exited.has(pids[0]);
      return child;
    },
    group: posix,
    baseMs: 20,
    maxMs: 40,
  });
  pools.push(pool);
  return { pool, pids, retiredAliveAtSuccessorSpawn: () => spawnedWhileRetiredAlive };
}

it.skipIf(!posix)(
  'a line-cap overflow retires the child and waits for its exit before a successor (POSIX only)',
  async () => {
    const h = harness(() => {});
    await expect(h.pool.run('cap', { mode: 'huge-line' }, () => {})).rejects.toThrow(
      'exceeded the cap',
    );
    const result = await h.pool.run('cap', { mode: 'ok' }, () => {});
    expect(h.pids).toHaveLength(2);
    expect(result.pid).toBe(h.pids[1]);
    expect(h.retiredAliveAtSuccessorSpawn()).toBe(false);
  },
);

it.skipIf(!posix)(
  'a stdin write failure retires the child and waits for its exit before a successor (POSIX only)',
  async () => {
    // The first child's input is closed before the request is written, so the write fails.
    const h = harness((child) => child.stdin!.destroy());
    await expect(h.pool.run('stdin', { mode: 'ok' }, () => {})).rejects.toThrow(
      'Provider input closed',
    );
    const result = await h.pool.run('stdin', { mode: 'ok' }, () => {});
    expect(h.pids).toHaveLength(2);
    expect(result.pid).toBe(h.pids[1]);
    expect(h.retiredAliveAtSuccessorSpawn()).toBe(false);
  },
);
