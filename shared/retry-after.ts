/** Longest wait a provider's Retry-After header can request. Decision: five minutes (task_plan.md). */
export const RETRY_AFTER_MAX_MS = 300_000;
/** Positive jitter added to a readable header, at most one second. Never subtracted. */
export const RETRY_AFTER_JITTER_MS = 1_000;

/**
 * Milliseconds to wait for a Retry-After header value: delta-seconds or an HTTP date. Returns undefined
 * when the value is missing or unreadable. Adds positive jitter and caps the total at the maximum.
 */
export function retryAfterMs(
  value: string | null | undefined,
  now = Date.now(),
  random: () => number = Math.random,
): number | undefined {
  const text = (value ?? '').trim();
  if (!text) return undefined;
  let base: number;
  if (/^\d+$/.test(text)) base = Number(text) * 1000;
  else {
    // An HTTP date always names its weekday and month. A bare number or sign is not a date.
    if (!/[A-Za-z]{3}/.test(text)) return undefined;
    const at = Date.parse(text);
    if (!Number.isFinite(at)) return undefined;
    base = Math.max(0, at - now);
  }
  const jitter = Math.floor(Math.min(Math.max(random(), 0), 0.999999) * RETRY_AFTER_JITTER_MS);
  return Math.min(base + jitter, RETRY_AFTER_MAX_MS);
}
