// Spec file 04 row 033: explicit usage-limit messages that activate the usage limit gate. Pure.
const USAGE_LIMIT_PATTERNS = [
  /plan (?:spend )?limit/i,
  /weekly (?:usage )?limit/i,
  /session limit/i,
  /rolling window (?:usage )?limit/i,
];

export function isUsageLimitMessage(text: string): boolean {
  return USAGE_LIMIT_PATTERNS.some((p) => p.test(text));
}

/**
 * AUD-04-033-C: the usage gate hold for a provider error. A usage-limit message with a known reset delay holds until that
 * reset; one with no delay holds as missing-reset; any other message gives no hold.
 */
export function usageHoldReason(
  text: string,
  retryAfterMs: number | undefined,
  now: number,
): { kind: 'known-reset'; resetAt: number } | { kind: 'missing-reset' } | null {
  if (!isUsageLimitMessage(text)) return null;
  if (retryAfterMs === undefined) return { kind: 'missing-reset' };
  return { kind: 'known-reset', resetAt: now + retryAfterMs };
}
