import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { startCheckpointLoop } from '../server/wal-checkpoint-wiring';

// Spec file 01, section 8.9 row 2 (AUD-01-055): the counting loop is started from the store,
// counts real top-level commits, and is stopped before the store closes.
let dir: string, store: Store;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-wal-wire-'));
  store = new Store(dir);
});
afterEach(() => {
  try {
    store.close();
  } catch {}
  rmSync(dir, { recursive: true, force: true });
});

it('reports one commit per top-level transaction, not nested savepoints or rollbacks', () => {
  let commits = 0;
  const off = store.onCommit(() => (commits += 1));
  store.transaction(() => {
    store.put('things', { id: 'a' });
    store.transaction(() => store.put('things', { id: 'b' }));
  });
  expect(commits).toBe(1);
  expect(() =>
    store.transaction(() => {
      store.put('things', { id: 'c' });
      throw new Error('roll back');
    }),
  ).toThrow('roll back');
  expect(commits).toBe(1);
  off();
  store.transaction(() => store.put('things', { id: 'd' }));
  expect(commits).toBe(1);
});

it('runs a pass once 64 commits have built up and the 1,000 ms gap has passed', async () => {
  let now = 0;
  let passes = 0;
  const loop = startCheckpointLoop(store, {
    now: () => now,
    tickMs: 0,
    runPass: async () => {
      passes += 1;
      return { busy: 0 };
    },
  });
  for (let i = 0; i < 63; i++) store.transaction(() => store.put('things', { id: 't' + i }));
  now = 1000;
  await loop.tickNow();
  expect(passes).toBe(0);
  store.transaction(() => store.put('things', { id: 'last' }));
  await loop.tickNow();
  expect(passes).toBe(1);
  await loop.stop();
});

it('stops before the store closes: no pass starts after stop, and stop waits for a running pass', async () => {
  let now = 0;
  let passes = 0;
  let release!: () => void;
  const loop = startCheckpointLoop(store, {
    now: () => now,
    tickMs: 0,
    runPass: () =>
      new Promise<{ busy: number }>((resolve) => {
        passes += 1;
        release = () => resolve({ busy: 0 });
      }),
  });
  for (let i = 0; i < 64; i++) store.transaction(() => store.put('things', { id: 'p' + i }));
  now = 1000;
  const running = loop.tickNow();
  const stopped = loop.stop();
  release();
  await running;
  await stopped;
  expect(passes).toBe(1);
  store.transaction(() => store.put('things', { id: 'after' }));
  now = 5000;
  await loop.tickNow();
  expect(passes).toBe(1);
});
