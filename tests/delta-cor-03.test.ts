import { it, expect } from 'vitest';
import { backgroundCompactionStep } from '../server/background-compaction';
import { channelRetryLimit } from '../server/channel-retry-cost';

// 0.96.7 delta (DLT-COR-03): background compaction prepares at 65 percent context fill (default off)
// and halts after 2 failed preparations. Channel retries run up to 3 times, capped at 1 retry above 0.25 USD.

it('prepares in the background only when enabled and fill reaches 65 percent', () => {
  expect(backgroundCompactionStep({ enabled: true, fill: 0.65, failedPrepares: 0 })).toBe('prepare');
  expect(backgroundCompactionStep({ enabled: true, fill: 0.9, failedPrepares: 0 })).toBe('prepare');
  expect(backgroundCompactionStep({ enabled: true, fill: 0.64, failedPrepares: 0 })).toBe('wait');
  expect(backgroundCompactionStep({ enabled: false, fill: 0.99, failedPrepares: 0 })).toBe('off');
});

it('halts background preparation after 2 failed preparations', () => {
  expect(backgroundCompactionStep({ enabled: true, fill: 0.9, failedPrepares: 1 })).toBe('prepare');
  expect(backgroundCompactionStep({ enabled: true, fill: 0.9, failedPrepares: 2 })).toBe('halt');
});

it('allows 3 channel retries at or below 0.25 USD and 1 retry above it', () => {
  expect(channelRetryLimit(0)).toBe(3);
  expect(channelRetryLimit(0.25)).toBe(3);
  expect(channelRetryLimit(0.26)).toBe(1);
  expect(channelRetryLimit(5)).toBe(1);
});
