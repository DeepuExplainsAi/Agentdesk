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
