import { it, expect } from 'vitest';
import { FrameWatchdog, FIRST_FRAME_MS, MID_STREAM_MS } from '../server/frame-watchdog';

// AUD-04-097-A: frame-progression watchdog for one remote desktop viewer stream. No first decoded frame within
// 60000 ms, or no decoded frame for 20000 ms during an active stream, is a stall. A permanently failed decoder is
// reported as a decoder failure instead, not as a stall.
it('the windows are 60000 ms to the first frame and 20000 ms mid-stream', () => {
  expect(FIRST_FRAME_MS).toBe(60_000);
  expect(MID_STREAM_MS).toBe(20_000);
});

it('no first frame within 60 seconds stalls the stream', () => {
  const wd = new FrameWatchdog(0);
  expect(wd.check(59_999, false)).toEqual({ state: 'ok' });
  expect(wd.check(60_000, false)).toEqual({ state: 'stalled', reason: 'first_frame' });
});

it('a pause of 20 seconds after frames started stalls the stream mid-stream', () => {
  const wd = new FrameWatchdog(0);
  wd.onFrame(1_000);
  expect(wd.check(20_999, false)).toEqual({ state: 'ok' });
  expect(wd.check(21_000, false)).toEqual({ state: 'stalled', reason: 'mid_stream' });
});

it('each decoded frame restarts the mid-stream window', () => {
  const wd = new FrameWatchdog(0);
  wd.onFrame(1_000);
  wd.onFrame(15_000);
  expect(wd.check(30_000, false)).toEqual({ state: 'ok' });
});

it('a permanently failed decoder is reported as a decoder failure, not a stall', () => {
  const wd = new FrameWatchdog(0);
  expect(wd.check(120_000, true)).toEqual({ state: 'decoder_failed' });
  wd.onFrame(1_000);
  expect(wd.check(100_000, true)).toEqual({ state: 'decoder_failed' });
});
