// Spec file 04 row (AUD-04-087), slice A: deterministic skip gates for inbound code-host webhook events. Gates run in the
// order filter, self, chain, refused; the first gate that matches gives the skip reason. Pure.
export const CODE_HOST_SKIP = { selfMs: 3_600_000, chainMs: 600_000, chainRuns: 3, offlineMs: 120_000 } as const;

export type CodeHostSkip = 'filter' | 'self' | 'chain' | 'refused';

export type CodeHostEvent = { branch: string; title: string; labels: string[]; actorIsBot: boolean; itemId: string };
export type CodeHostFilter = { branch?: string; titleIncludes?: string; label?: string; botOnly?: boolean };

export type CodeHostSkipInput = {
  now: number;
  event: CodeHostEvent;
  filter: CodeHostFilter;
  /** Time of an automation output of this host that caused the event, if any. */
  causedByOwnOutputAt?: number;
  /** Start times of earlier runs on the same item. */
  recentRunsOnItem: number[];
  /** True when a policy or pause refuses the event. */
  refused: boolean;
};

function filterMismatch(event: CodeHostEvent, filter: CodeHostFilter): boolean {
  if (filter.branch !== undefined && event.branch !== filter.branch) return true;
  if (filter.titleIncludes !== undefined && !event.title.includes(filter.titleIncludes)) return true;
  if (filter.label !== undefined && !event.labels.includes(filter.label)) return true;
  if (filter.botOnly && !event.actorIsBot) return true;
  return false;
}

/** Returns the first skip reason, or null when the event may run. */
export function codeHostSkipReason(input: CodeHostSkipInput): CodeHostSkip | null {
  if (filterMismatch(input.event, input.filter)) return 'filter';
  if (input.causedByOwnOutputAt !== undefined && input.now - input.causedByOwnOutputAt <= CODE_HOST_SKIP.selfMs) return 'self';
  const inWindow = input.recentRunsOnItem.filter((at) => input.now - at <= CODE_HOST_SKIP.chainMs).length;
  if (inWindow >= CODE_HOST_SKIP.chainRuns) return 'chain';
  if (input.refused) return 'refused';
  return null;
}

/** Consecutive offline downtime notices arriving within the merge window are merged into one. */
export function offlineNoticeMerges(previousAt: number, at: number): boolean {
  return at - previousAt <= CODE_HOST_SKIP.offlineMs;
}
