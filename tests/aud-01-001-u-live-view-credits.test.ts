import { it, expect } from 'vitest';
import { FrameCredits, moveSendDue, LIVE_FRAMES_IN_FLIGHT } from '../server/live-view-credits';
import { MOVE_COALESCE_MS } from '../server/session-slots';

// Spec file 01, section 6.1 row 4: the live browser view keeps at most 4 frames in flight, and holds pointer moves
// for 1 s (coalescing). A frame is sent only when a credit is free; acks return credits.
it('uses 4 frames in flight and the 1 s move hold', () => {
  expect(LIVE_FRAMES_IN_FLIGHT).toBe(4);
  expect(MOVE_COALESCE_MS).toBe(1000);
});

it('sends 4 frames and holds the fifth until an ack returns a credit', () => {
  const c = new FrameCredits(LIVE_FRAMES_IN_FLIGHT);
  for (let i = 0; i < 4; i++) expect(c.tryTake()).toBe(true);
  expect(c.tryTake()).toBe(false);
  c.ack();
  expect(c.tryTake()).toBe(true);
  expect(c.inFlight).toBe(4);
});

it('an ack with nothing in flight does not create credit', () => {
  const c = new FrameCredits(2);
  c.ack();
  expect(c.inFlight).toBe(0);
  expect(c.tryTake()).toBe(true);
  expect(c.tryTake()).toBe(true);
  expect(c.tryTake()).toBe(false);
});

it('a pointer move is sent when 1 s has passed since the last sent move', () => {
  expect(moveSendDue(0, 999)).toBe(false);
  expect(moveSendDue(0, 1000)).toBe(true);
  expect(moveSendDue(0, 0)).toBe(false);
});
