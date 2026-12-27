import { it, expect } from 'vitest';
import { recordingSizeAction, combinedFootprintFits, REC_GRACEFUL_BYTES, REC_HARD_BYTES, REC_COMBINED_BYTES } from '../server/recording-size-caps';

// AUD-01-028-A: video recording size caps. A graceful stop triggers at 90 MiB, a hard cutoff at 100 MiB, and combined
// recording footprint across all active tabs stays within 200 MiB.
const MiB = 1024 * 1024;
it('the size caps match the spec', () => {
  expect(REC_GRACEFUL_BYTES).toBe(90 * MiB);
  expect(REC_HARD_BYTES).toBe(100 * MiB);
  expect(REC_COMBINED_BYTES).toBe(200 * MiB);
});

it('below 90 MiB a recording continues; from 90 MiB it stops gracefully; at 100 MiB it is cut off', () => {
  expect(recordingSizeAction(90 * MiB - 1)).toBe('continue');
  expect(recordingSizeAction(90 * MiB)).toBe('graceful_stop');
  expect(recordingSizeAction(100 * MiB - 1)).toBe('graceful_stop');
  expect(recordingSizeAction(100 * MiB)).toBe('hard_cutoff');
});

it('combined recording footprint may not pass 200 MiB across active tabs', () => {
  expect(combinedFootprintFits(200 * MiB - 10, 10)).toBe(true);
  expect(combinedFootprintFits(200 * MiB - 9, 10)).toBe(false);
});
