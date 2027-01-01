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

/**
 * AUD-04-054-B: per-conversation breaker state for the compaction handoff. A failed compaction counts toward the
 * consecutive-failure breaker; each successful cycle records its before and after token counts. A trigger counts toward
 * the repeated breaker only when the history has a user message, keyed by that message, so a new user message resets it.
 */
export class CompactionBreakers {
  private readonly failures = new Map<string, number>();
  private readonly cycles = new Map<string, { beforeTokens: number; afterTokens: number }[]>();
  private readonly triggers = new Map<string, { userKey: string; count: number }>();

  constructor(private readonly limit = 64) {}

  private bounded<V>(map: Map<string, V>, key: string) {
    if (!map.has(key) && map.size >= this.limit) map.delete(map.keys().next().value as string);
  }

  failed(conversationId: string): void {
    this.bounded(this.failures, conversationId);
    this.failures.set(conversationId, (this.failures.get(conversationId) ?? 0) + 1);
  }

  succeeded(conversationId: string, beforeTokens: number, afterTokens: number): void {
    this.failures.delete(conversationId);
    this.bounded(this.cycles, conversationId);
    const list = this.cycles.get(conversationId) ?? [];
    list.push({ beforeTokens, afterTokens });
    this.cycles.set(conversationId, list.slice(-COMPACTION_BREAKERS.ineffectiveCycles));
  }

  /** True when the handoff may run. Counts the trigger when it runs. */
  allowHandoff(conversationId: string, userKey: string | undefined, contextWindow: number): boolean {
    if (failureBreakerTripped(this.failures.get(conversationId) ?? 0)) return false;
    if (ineffectiveBreakerTripped({ cycles: this.cycles.get(conversationId) ?? [], contextWindow })) return false;
    if (userKey !== undefined) {
      const seen = this.triggers.get(conversationId);
      const count = seen && seen.userKey === userKey ? seen.count : 0;
      if (repeatedBreakerTripped(count)) return false;
      this.bounded(this.triggers, conversationId);
      this.triggers.set(conversationId, { userKey, count: count + 1 });
    }
    return true;
  }
}
