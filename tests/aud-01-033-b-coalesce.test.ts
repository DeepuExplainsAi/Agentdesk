import { it, expect } from 'vitest';
import { HeldMoveCoalescer, pointerFrameAllowed } from '../server/frame-flow';

// AUD-01-033-B: held-move frames coalesce into the latest position for up to 1000 ms; any other event flushes the
// pending move first. Pointer frames whose coordinates exceed 100000 are rejected (the socket closes with 1008).
it('keeps only the latest held move and flushes it after 1000 ms', () => {
  const c = new HeldMoveCoalescer();
  expect(c.push({ x: 1, y: 1 }, 0)).toEqual([]);
  expect(c.push({ x: 5, y: 9 }, 300)).toEqual([]);
  expect(c.tick(999)).toEqual([]);
  expect(c.tick(1000)).toEqual([{ x: 5, y: 9 }]);
  expect(c.tick(2000)).toEqual([]);
});

it('flushes the pending move before another event', () => {
  const c = new HeldMoveCoalescer();
  c.push({ x: 2, y: 2 }, 0);
  expect(c.flush()).toEqual([{ x: 2, y: 2 }]);
  expect(c.flush()).toEqual([]);
});

it('rejects a pointer frame with a coordinate beyond 100000', () => {
  expect(pointerFrameAllowed({ x: 100_000, y: -100_000 })).toBe(true);
  expect(pointerFrameAllowed({ x: 100_001, y: 0 })).toBe(false);
  expect(pointerFrameAllowed({ x: 0, y: Number.NaN })).toBe(false);
});
