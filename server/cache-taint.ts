// AUD-01-023-A: cross-tab cache taint check before arbitrary script runs on a tab. Pure.
export type OtherTab = { agentId: string; origin: string; hasCacheOrWorker: boolean };

export type ScriptEvalPlan = { action: 'allow' } | { action: 'purge'; origin: string };

/**
 * Another agent's tab on the same origin that holds Cache Storage or a Service Worker means the origin's caches and
 * workers are purged before the script runs. The same agent's tabs never count.
 */
export function scriptEvalPlan(input: { agentId: string; origin: string; others: OtherTab[] }): ScriptEvalPlan {
  const conflict = input.others.some(
    (t) => t.agentId !== input.agentId && t.origin === input.origin && t.hasCacheOrWorker,
  );
  return conflict ? { action: 'purge', origin: input.origin } : { action: 'allow' };
}
