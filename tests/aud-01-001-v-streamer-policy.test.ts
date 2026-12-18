import { it, expect } from 'vitest';
import {
  STREAMER_START_TRIES,
  STREAMER_READY_PROBE_MS,
  STREAMER_SLOTS,
  STREAMER_STALL_MS,
  STREAMER_FIRST_FRAME_MS,
  canStartStreamer,
  streamerStalled,
  firstFrameTimedOut,
} from '../server/streamer-policy';

// Spec file 01, section 6.1 row 3: the remote desktop streamer makes 3 start tries, probes readiness for 5 s, allows
// 4 concurrent streamer slots, and monitors stalls (20 s after frames) and the first frame (60 s).
it('uses the spec values', () => {
  expect(STREAMER_START_TRIES).toBe(3);
  expect(STREAMER_READY_PROBE_MS).toBe(5000);
  expect(STREAMER_SLOTS).toBe(4);
  expect(STREAMER_STALL_MS).toBe(20000);
  expect(STREAMER_FIRST_FRAME_MS).toBe(60000);
});

it('allows 3 start tries and refuses the fourth', () => {
  expect(canStartStreamer({ tries: 0, activeSlots: 0 })).toBe(true);
  expect(canStartStreamer({ tries: 2, activeSlots: 0 })).toBe(true);
  expect(canStartStreamer({ tries: 3, activeSlots: 0 })).toBe(false);
});

it('refuses a start when all 4 slots are in use', () => {
  expect(canStartStreamer({ tries: 0, activeSlots: 3 })).toBe(true);
  expect(canStartStreamer({ tries: 0, activeSlots: 4 })).toBe(false);
});

it('a stream stalls only after 20 s with no frame', () => {
  expect(streamerStalled(1000, 1000 + 20000)).toBe(false);
  expect(streamerStalled(1000, 1000 + 20001)).toBe(true);
});

it('no first frame within 60 s is a timeout; a frame before that is not', () => {
  expect(firstFrameTimedOut(0, undefined, 60000)).toBe(false);
  expect(firstFrameTimedOut(0, undefined, 60001)).toBe(true);
  expect(firstFrameTimedOut(0, 5000, 60001)).toBe(false);
});
