// Spec file 01 row 84 (AUD-01-084): provider-account-model hold times and the backup-model failover order. Pure.

const MIN = 60000;
export const HOLD_TIMES = {
  resetGraceMs: 30000,
  pollMs: 15 * MIN,
  transientMs: 10 * MIN,
  credentialCapMs: 60 * MIN,
} as const;

export type HoldReason =
  | { kind: 'known-reset'; resetAt: number }
  | { kind: 'unknown' }
  | { kind: 'transient' }
  | { kind: 'credential'; repeats: number };

/** Time until which the provider-account-model stays held. */
export function holdUntil(reason: HoldReason, now: number): number {
  switch (reason.kind) {
    case 'known-reset':
      return reason.resetAt + HOLD_TIMES.resetGraceMs;
    case 'unknown':
      return now + HOLD_TIMES.pollMs;
    case 'transient':
      return now + HOLD_TIMES.transientMs;
    case 'credential': {
      // Doubles from the transient hold per repeated credential failure, capped at 60 minutes.
      const step = HOLD_TIMES.transientMs * 2 ** Math.max(0, reason.repeats - 1);
      return now + Math.min(HOLD_TIMES.credentialCapMs, step);
    }
  }
}

/** The first backup model, in the agent's order, that is neither blocked nor already tried for this delivery. */
export function nextBackupModel(
  order: string[],
  blocked: Set<string>,
  tried: Set<string>,
): string | null {
  return order.find((m) => !blocked.has(m) && !tried.has(m)) ?? null;
}

export type ModelCandidate = { provider: string; model: string };

/**
 * AUD-01-084: the cascade order. The primary model comes first. Configured backup models are used when set; with none
 * set, the same provider's next models follow in list order after the primary, wrapping around.
 */
export function backupCandidates(
  primary: ModelCandidate,
  configured: ModelCandidate[],
  providerModels: string[],
): ModelCandidate[] {
  if (configured.length) return [primary, ...configured];
  const at = providerModels.indexOf(primary.model);
  const rotated = at < 0 ? providerModels : [...providerModels.slice(at + 1), ...providerModels.slice(0, at)];
  const seen = new Set<string>([primary.model]);
  const next: ModelCandidate[] = [];
  for (const model of rotated) {
    if (seen.has(model)) continue;
    seen.add(model);
    next.push({ provider: primary.provider, model });
  }
  return [primary, ...next];
}
