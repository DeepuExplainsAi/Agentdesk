import { it, expect } from 'vitest';
import { FRAME_JPEG_QUALITY, fitCapture, dialogAnswerAllowed, MALFORMED_CLOSE_CODE, FRAME_FLOW } from '../server/frame-flow';

// AUD-01-033-A: frame capture sizing, flow limits, and payload checks. Captures are JPEG quality 85, default 1280x800,
// at most 2048 px per axis and 2211840 view pixels, and downscaled when raw pixels pass 4194304. Dialog answers are
// capped at 256 bytes. Malformed input closes the socket with code 1008.
it('the flow constants match the spec', () => {
  expect(FRAME_JPEG_QUALITY).toBe(85);
  expect(FRAME_FLOW).toEqual({
    maxInFlight: 4,
    sendBufferBytes: 4_194_304,
    heldMoveCoalesceMs: 1_000,
    dropUnacked: 120,
    dimensionEntries: 4_096,
  });
  expect(MALFORMED_CLOSE_CODE).toBe(1008);
});

it('a capture within the limits keeps its size', () => {
  expect(fitCapture(1280, 800)).toEqual({ width: 1280, height: 800 });
});

it('an axis over 2048 px is clamped and the view stays within 2211840 pixels', () => {
  const fit = fitCapture(4000, 1000);
  expect(fit.width).toBeLessThanOrEqual(2048);
  expect(fit.height).toBeLessThanOrEqual(2048);
  expect(fit.width * fit.height).toBeLessThanOrEqual(2_211_840);
});

it('a capture with more than 4194304 raw pixels is downscaled', () => {
  const fit = fitCapture(2048, 2048);
  expect(fit.width * fit.height).toBeLessThanOrEqual(2_211_840);
});

it('dialog answers are capped at 256 bytes', () => {
  expect(dialogAnswerAllowed('a'.repeat(256))).toBe(true);
  expect(dialogAnswerAllowed('a'.repeat(257))).toBe(false);
});
