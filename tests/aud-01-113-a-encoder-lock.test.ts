import { it, expect } from 'vitest';
import { encoderChoice, ENCODER_FALLBACK_LOCK_MS } from '../server/encoder-fallback-lock';

// AUD-01-113-A: after a hardware encoder failure the streamer uses the software encoder for 7 days, then tries
// hardware again.
const DAY = 24 * 60 * 60 * 1000;

it('locks the software encoder for 7 days from the failure', () => {
  expect(ENCODER_FALLBACK_LOCK_MS).toBe(7 * DAY);
  expect(encoderChoice({ hardwareFailedAt: undefined, now: 1_000 })).toBe('hardware');
  expect(encoderChoice({ hardwareFailedAt: 0, now: 7 * DAY - 1 })).toBe('software');
  expect(encoderChoice({ hardwareFailedAt: 0, now: 7 * DAY })).toBe('hardware');
});
