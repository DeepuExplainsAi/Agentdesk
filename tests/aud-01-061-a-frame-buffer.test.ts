import { it, expect } from 'vitest';
import { ViewerFrameBuffer, VIEWER_FRAME_BUFFER } from '../server/viewer-frame-buffer';

// AUD-01-061-A: the viewer stream holds at most 32 frames and 1 MiB of frame bytes. A frame that would exceed either
// limit is refused and not stored; the caller decides what to do. Acknowledging a frame frees its room.
it('names the frame buffer limits from the spec', () => {
  expect(VIEWER_FRAME_BUFFER).toEqual({ maxFrames: 32, maxBytes: 1_048_576 });
});

it('refuses a 33rd frame and a frame that would pass 1 MiB', () => {
  const buf = new ViewerFrameBuffer();
  for (let i = 0; i < 32; i++) expect(buf.push(`f${i}`, 10)).toBe('ok');
  expect(buf.push('f32', 10)).toBe('full');
  expect(buf.count()).toBe(32);
  buf.ack('f0');
  expect(buf.push('f32', 10)).toBe('ok');
  const big = new ViewerFrameBuffer();
  expect(big.push('a', 1_000_000)).toBe('ok');
  expect(big.push('b', 48_577)).toBe('bytes-full');
  expect(big.push('b', 48_576)).toBe('ok');
  expect(big.bytes()).toBe(1_048_576);
});
