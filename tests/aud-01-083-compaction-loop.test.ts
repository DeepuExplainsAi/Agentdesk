import { it, expect } from 'vitest';
import { CompactionLoopGuard, compactionIsProductive, COMPACTION_LIMITS } from '../server/compaction-loop';

// Spec file 01 row 83 (AUD-01-083): handoff compactions stop after 3 consecutive attempts unless productive
// (at least 3 meaningful tool calls); origin tracking is bounded (4,096 chats, 256 turns) inside a 60-minute window;
// compaction retries are tracked up to 64 entries.
it('the limits match the spec', () => {
  expect(COMPACTION_LIMITS).toEqual({
    handoffAttempts: 3,
    productiveToolCalls: 3,
    originChats: 4096,
    recentTurns: 256,
    windowMs: 3600000,
    retryEntries: 64,
  });
});

it('a compaction is productive with at least 3 meaningful tool calls', () => {
  expect(compactionIsProductive(2)).toBe(false);
  expect(compactionIsProductive(3)).toBe(true);
});

it('three consecutive unproductive handoffs stop the loop; a productive one resets the streak', () => {
  const g = new CompactionLoopGuard();
  g.handoff('c1', 0, 0);
  g.handoff('c1', 0, 1000);
  expect(g.stopped('c1', 2000)).toBe(false);
  g.handoff('c1', 0, 2000);
  expect(g.stopped('c1', 3000)).toBe(true);
  g.handoff('c2', 0, 0);
  g.handoff('c2', 5, 1000);
  g.handoff('c2', 0, 2000);
  g.handoff('c2', 0, 3000);
  expect(g.stopped('c2', 4000)).toBe(false);
});

it('the streak is bounded by the 60-minute loop window', () => {
  const g = new CompactionLoopGuard();
  for (let i = 0; i < 3; i++) g.handoff('c1', 0, i * 1000);
  expect(g.stopped('c1', 3000)).toBe(true);
  expect(g.stopped('c1', 3600000 + 3000)).toBe(false);
});

it('origin tracking keeps at most 4,096 chats and 256 recent turns per chat', () => {
  const g = new CompactionLoopGuard();
  for (let i = 0; i < 4097; i++) g.handoff('chat-' + i, 0, i);
  expect(g.trackedChats()).toBe(4096);
  for (let i = 0; i < 300; i++) g.handoff('turns', 0, i);
  expect(g.trackedTurns('turns')).toBe(256);
});

it('compaction retry entries are tracked up to 64', () => {
  const g = new CompactionLoopGuard();
  for (let i = 0; i < 70; i++) g.retry('r-' + i);
  expect(g.trackedRetries()).toBe(64);
});
