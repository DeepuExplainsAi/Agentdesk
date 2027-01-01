// AUD-04-083-A: extension OAuth lifecycle timings and refused scope memory. Pure.
export const OAUTH_TIMING = { checkMs: 10_000, renewMs: 45_000, revokeMs: 5_000, refreshLeadMs: 60_000 } as const;

/** A token is renewed once it is within the refresh lead of its expiry (or already expired). */
export function renewalDue(expiresAt: number, now: number): boolean {
  return expiresAt - now <= OAUTH_TIMING.refreshLeadMs;
}

/** Refused dynamic scope additions, per tool, so repeated calls do not start the OAuth prompt again. */
export class ScopeRefusals {
  private readonly refused = new Set<string>();

  refuse(tool: string, scope: string): void {
    this.refused.add(JSON.stringify([tool, scope]));
  }

  isRefused(tool: string, scope: string): boolean {
    return this.refused.has(JSON.stringify([tool, scope]));
  }
}
