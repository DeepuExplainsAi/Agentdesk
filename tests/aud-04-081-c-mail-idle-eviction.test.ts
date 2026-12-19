import { it, expect } from 'vitest';
import { shouldEvictIdleSpare, MAIL_IDLE_EVICT_MS } from '../server/mail-pool-policy';

// Spec file 04, row 185 (Connection Pool and Adaptive Throttling): idle spare pooled IMAP clients are evicted after
// 90,000 ms; SMTP after 60,000 ms. Evicted only when spare (not in use) and idle strictly past the limit.
it('uses the spec idle limits per protocol', () => {
  expect(MAIL_IDLE_EVICT_MS).toEqual({ imap: 90000, smtp: 60000 });
});

it('evicts an idle spare IMAP client only strictly past 90000 ms', () => {
  expect(shouldEvictIdleSpare({ protocol: 'imap', idleSince: 0, now: 90000, inUse: false })).toBe(false);
  expect(shouldEvictIdleSpare({ protocol: 'imap', idleSince: 0, now: 90001, inUse: false })).toBe(true);
});

it('evicts an idle spare SMTP client only strictly past 60000 ms', () => {
  expect(shouldEvictIdleSpare({ protocol: 'smtp', idleSince: 0, now: 60000, inUse: false })).toBe(false);
  expect(shouldEvictIdleSpare({ protocol: 'smtp', idleSince: 0, now: 60001, inUse: false })).toBe(true);
});

it('never evicts a client that is in use', () => {
  expect(shouldEvictIdleSpare({ protocol: 'imap', idleSince: 0, now: 999999, inUse: true })).toBe(false);
});
