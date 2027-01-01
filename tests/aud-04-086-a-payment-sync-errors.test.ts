import { it, expect } from 'vitest';
import { PAYMENT_SYNC, syncBannerForStatus, accountCurrency } from '../server/payment-sync-errors';

// AUD-04-086-A: payment processor connector error mapping. External payment sync uses 30000 ms request timeouts, maps
// 401, 403, 429 and any other non-2xx to sync-status banners, and defaults a missing account currency to USD.
it('uses a 30000 ms request timeout', () => {
  expect(PAYMENT_SYNC.timeoutMs).toBe(30_000);
});

it('maps 401, 403, 429 and other non-2xx responses to banners, and shows no banner on 2xx', () => {
  expect(syncBannerForStatus(401)).toBe('invalid-key');
  expect(syncBannerForStatus(403)).toBe('permission-denied');
  expect(syncBannerForStatus(429)).toBe('rate-limited');
  expect(syncBannerForStatus(500)).toBe('upstream-failure');
  expect(syncBannerForStatus(404)).toBe('upstream-failure');
  expect(syncBannerForStatus(200)).toBeNull();
  expect(syncBannerForStatus(204)).toBeNull();
});

it('defaults a missing or blank account currency to USD and upper-cases the rest', () => {
  expect(accountCurrency(undefined)).toBe('USD');
  expect(accountCurrency(null)).toBe('USD');
  expect(accountCurrency('   ')).toBe('USD');
  expect(accountCurrency('eur')).toBe('EUR');
});
