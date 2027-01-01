import { it, expect } from 'vitest';
import {
  COMPACTION_BREAKERS,
  minExpectedGrowth,
  failureBreakerTripped,
  ineffectiveBreakerTripped,
  repeatedBreakerTripped,
} from '../server/compaction-breakers';

// AUD-04-054-A: compaction circuit breakers. Halt after 2 consecutive failed compactions; halt when two cycles in a row
// cut less than the minimum expected reduction (the larger of 1024 tokens and 5 percent of the context window) and usage
// stays at or above 70 percent; halt after 2 repeated triggers without user progress.
it('names the breaker values from the spec', () => {
  expect(COMPACTION_BREAKERS).toEqual({
    consecutiveFailures: 2,
    minGrowthTokens: 1_024,
    minGrowthPercent: 5,
    pressurePercent: 70,
    ineffectiveCycles: 2,
    repeatedTriggers: 2,
  });
});

it('uses the larger of 1024 tokens and 5 percent of the window as the minimum reduction', () => {
  expect(minExpectedGrowth(100_000)).toBe(5_000);
  expect(minExpectedGrowth(10_000)).toBe(1_024);
});

it('trips after 2 consecutive failures and not after 1', () => {
  expect(failureBreakerTripped(1)).toBe(false);
  expect(failureBreakerTripped(2)).toBe(true);
});

it('trips when 2 cycles in a row cut too little while usage stays at or above 70 percent', () => {
  const window = 100_000;
  const weak = { beforeTokens: 80_000, afterTokens: 79_500 };
  const strong = { beforeTokens: 80_000, afterTokens: 40_000 };
  expect(ineffectiveBreakerTripped({ cycles: [weak, weak], contextWindow: window })).toBe(true);
  expect(ineffectiveBreakerTripped({ cycles: [strong, weak], contextWindow: window })).toBe(false);
  // Usage below 70 percent does not halt even when the cuts are small.
  const low = { beforeTokens: 60_000, afterTokens: 59_900 };
  expect(ineffectiveBreakerTripped({ cycles: [low, low], contextWindow: window })).toBe(false);
});

it('trips after 2 repeated triggers without user progress', () => {
  expect(repeatedBreakerTripped(1)).toBe(false);
  expect(repeatedBreakerTripped(2)).toBe(true);
});
