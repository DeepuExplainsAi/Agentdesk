import { it, expect } from 'vitest';
import { createCheckpointLoop } from '../server/wal-checkpoint-loop';

// Spec file 01, section 8.9 row 2 (AUD-01-055): the loop counts transactions and WAL frames, runs a pass when
// checkpointDue says so, and stops through the shared state: shutdown closes the state, waits for a running pass, and
// later ticks do nothing. Time is injected.
function clock() {
  let now = 0;
  return { now: () => now, advance: (ms: number) => (now += ms) };
}

it('runs a pass after 64 transactions once the 1,000 ms gap has passed', async () => {
  const c = clock();
  let passes = 0;
  const loop = createCheckpointLoop({
    now: c.now,
    runPass: async () => {
      passes += 1;
      return { busy: 0, log: 0, checkpointed: 0 };
    },
  });
  for (let i = 0; i < 64; i++) loop.noteTransaction();
  await loop.tick();
  expect(passes).toBe(0); // gap not yet passed
  c.advance(1000);
  await loop.tick();
  expect(passes).toBe(1);
  await loop.tick(); // counters were reset by the pass
  expect(passes).toBe(1);
});

it('runs a pass after 2,000 WAL frames', async () => {
  const c = clock();
  let passes = 0;
  const loop = createCheckpointLoop({
    now: c.now,
    runPass: async () => {
      passes += 1;
      return { busy: 0, log: 0, checkpointed: 0 };
    },
  });
  loop.noteFrames(2000);
  c.advance(1000);
  await loop.tick();
  expect(passes).toBe(1);
});

it('stop waits for the state to drain, and later ticks run nothing', async () => {
  const c = clock();
  let passes = 0;
  const loop = createCheckpointLoop({
    now: c.now,
    runPass: async () => {
      passes += 1;
      return { busy: 0, log: 0, checkpointed: 0 };
    },
  });
  expect(await loop.stop()).toBe('drained');
  for (let i = 0; i < 64; i++) loop.noteTransaction();
  c.advance(5000);
  await loop.tick();
  expect(passes).toBe(0);
});
