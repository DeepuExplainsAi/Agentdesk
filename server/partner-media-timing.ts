// AUD-04-090-A: external partner media provider timing. Pure.
export const PARTNER_MEDIA = { singleCallMs: 120_000 } as const;

export function partnerCallTimedOut(startedAt: number, now: number): boolean {
  return now - startedAt >= PARTNER_MEDIA.singleCallMs;
}
