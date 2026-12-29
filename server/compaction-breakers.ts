// AUD-04-054-A: circuit breakers for automatic compaction. Pure.
export const COMPACTION_BREAKERS = {
  consecutiveFailures: 2,
  minGrowthTokens: 1_024,
  minGrowthPercent: 5,
  pressurePercent: 70,
  ineffectiveCycles: 2,
  repeatedTriggers: 2,
} as const;

/** The minimum expected reduction: the larger of 1024 tokens and 5 percent of the context window. */
export function minExpectedGrowth(contextWindow: number): number {
  return Math.max(COMPACTION_BREAKERS.minGrowthTokens, (contextWindow * COMPACTION_BREAKERS.minGrowthPercent) / 100);
}

export function failureBreakerTripped(consecutiveFailedAttempts: number): boolean {
  return consecutiveFailedAttempts >= COMPACTION_BREAKERS.consecutiveFailures;
}

/**
 * Interpretation recorded in the task plan: a cycle is ineffective when it cuts fewer tokens than the minimum expected
 * reduction. The breaker trips when the last ineffectiveCycles cycles are all ineffective and the post-compaction usage
 * is at or above pressurePercent of the window.
 */
export function ineffectiveBreakerTripped(input: {
  cycles: { beforeTokens: number; afterTokens: number }[];
  contextWindow: number;
}): boolean {
  const n = COMPACTION_BREAKERS.ineffectiveCycles;
  if (input.cycles.length < n) return false;
  const recent = input.cycles.slice(-n);
  const floor = minExpectedGrowth(input.contextWindow);
  const allWeak = recent.every((c) => c.beforeTokens - c.afterTokens < floor);
  const last = recent[recent.length - 1];
  const usagePercent = (last.afterTokens / input.contextWindow) * 100;
  return allWeak && usagePercent >= COMPACTION_BREAKERS.pressurePercent;
}

export function repeatedBreakerTripped(triggersWithoutUserProgress: number): boolean {
  return triggersWithoutUserProgress >= COMPACTION_BREAKERS.repeatedTriggers;
}
