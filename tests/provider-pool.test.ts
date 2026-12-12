import { it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { ProviderPool } from '../server/provider-pool';

// Process-group semantics (kill -pid, grandchild cleanup) are POSIX-only; the pool skips them on win32.
const posix = process.platform !== 'win32';
const fixture = join(process.cwd(), 'tests/fixtures/pool-provider.mjs');
const pools: ProviderPool[] = [];
afterEach(() => {
  for (const pool of pools.splice(0)) pool.close();
});

function make(spawned: { count: number }, extra: Partial<ConstructorParameters<typeof ProviderPool>[0]> = {}) {
  const pool = new ProviderPool({
    spawn: () => {
      spawned.count++;
      return spawn(process.execPath, [fixture], {
        stdio: ['pipe', 'pipe', 'pipe'],
        detached: posix,
      });
    },
    group: posix,
    baseMs: 50,
    maxMs: 200,
    ...extra,
  });
  pools.push(pool);
  return pool;
}

const collect = (events: any[]) => (e: any) => {
  events.push(e);
};

it('drains stderr for the child life, so a flood cannot block a turn end', async () => {
  const spawned = { count: 0 };
  const pool = make(spawned);
  const events: any[] = [];
  await pool.run('flood', { mode: 'stderr-flood' }, collect(events));
  expect(events.some((e) => e.text === 'flooded')).toBe(true);
});

it('a failed startup is replaced, so the next turn does not reuse the dead child', async () => {
  const spawned = { count: 0 };
  const pool = new ProviderPool({
    spawn: () => {
      spawned.count++;
      // The first spawn names a missing executable; later spawns run the fixture.
      const command = spawned.count === 1 ? '/definitely/not/a/binary' : process.execPath;
      const args = spawned.count === 1 ? [] : [fixture];
      return spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'], detached: posix });
    },
    group: posix,
    baseMs: 50,
    maxMs: 200,
  });
  pools.push(pool);
  await expect(pool.run('startup', { mode: 'ok' }, () => {})).rejects.toThrow();
  const events: any[] = [];
  await pool.run('startup', { mode: 'ok' }, collect(events));
  expect(events.some((e) => e.type === 'delta')).toBe(true);
  expect(spawned.count).toBe(2);
});

it.skipIf(!posix)('a crashed child is replaced only after its group is cleaned up', async () => {
  const spawned = { count: 0 };
  const pool = make(spawned);
  const pidFile = join(mkdtempSync(join(tmpdir(), 'pool-')), 'grandchild.pid');
  await pool.run('group', { mode: 'grandchild', pidFile }, () => {});
  const grandchild = Number(readFileSync(pidFile, 'utf8'));
  await expect(pool.run('group', { mode: 'crash' }, () => {})).rejects.toThrow('Provider exited during the turn');
  // Turns are refused during the backoff; once a replacement answers, the crashed group is gone.
  const deadline = Date.now() + 5000;
  let replaced = false;
  while (!replaced && Date.now() < deadline) {
    await pool.run('group', { mode: 'ok' }, () => {}).then(
      () => (replaced = true),
      () => new Promise((r) => setTimeout(r, 25)),
    );
  }
  expect(replaced).toBe(true);
  expect(() => process.kill(grandchild, 0)).toThrow();
});

it('an output line over the cap fails the turn before it is buffered', async () => {
  const spawned = { count: 0 };
  const pool = make(spawned, { maxMs: 200 });
  await expect(pool.run('cap', { mode: 'huge-line' }, () => {})).rejects.toThrow('exceeded the cap');
});

it('a consumer that throws fails that turn with its error, not a swallowed one', async () => {
  const spawned = { count: 0 };
  const pool = make(spawned);
  await expect(
    pool.run('consumer', { mode: 'ok' }, () => {
      throw new Error('consumer broke');
    }),
  ).rejects.toThrow('consumer broke');
});

it('an explicit provider error event reaches the consumer', async () => {
  const spawned = { count: 0 };
  const pool = make(spawned);
  const seen: any[] = [];
  await pool.run('errev', { mode: 'error-event' }, (e) => {
    seen.push(e);
    if (e.type === 'error') throw new Error(e.message);
  }).catch((error) => seen.push({ rejected: error.message }));
  expect(seen).toContainEqual({ rejected: 'provider said no' });
});

it('stop cancels a pending restart, so no process is spawned afterwards', async () => {
  const spawned = { count: 0 };
  const pool = make(spawned, { baseMs: 300, maxMs: 300 });
  await expect(pool.run('cancel', { mode: 'crash' }, () => {})).rejects.toThrow();
  expect(pool.health().find((h) => h.key === 'cancel')?.state).toBe('restarting');
  await pool.stop('cancel');
  const before = spawned.count;
  await new Promise((r) => setTimeout(r, 700));
  expect(spawned.count).toBe(before);
  expect(pool.health().find((h) => h.key === 'cancel')?.state).toBe('starting');
});
