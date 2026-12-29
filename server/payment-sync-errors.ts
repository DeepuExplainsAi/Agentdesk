// AUD-04-086-A: payment processor connector error mapping. Pure.
export const PAYMENT_SYNC = { timeoutMs: 30_000, defaultCurrency: 'USD' } as const;

export type SyncBanner = 'invalid-key' | 'permission-denied' | 'rate-limited' | 'upstream-failure';

/** The sync-status banner for an HTTP status, or null when the call succeeded (2xx). */
export function syncBannerForStatus(status: number): SyncBanner | null {
  if (status >= 200 && status < 300) return null;
  if (status === 401) return 'invalid-key';
  if (status === 403) return 'permission-denied';
  if (status === 429) return 'rate-limited';
  return 'upstream-failure';
}

/** A missing or blank account currency falls back to USD; otherwise the code is upper-cased. */
export function accountCurrency(currency: string | null | undefined): string {
  const code = (currency ?? '').trim().toUpperCase();
  return code || PAYMENT_SYNC.defaultCurrency;
}
