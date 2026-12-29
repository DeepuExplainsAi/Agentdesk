import { it, expect } from 'vitest';
import { OAUTH_TIMING, renewalDue, ScopeRefusals } from '../server/oauth-timing';

// AUD-04-083-A: extension OAuth lifecycle timeouts. Token checks time out at 10000 ms, renewals at 45000 ms, and
// revocations at 5000 ms. A token refreshes 60000 ms before it expires. A refused scope addition is persisted, so a
// repeated tool call does not start the OAuth prompt again.
it('names the OAuth lifecycle timings', () => {
  expect(OAUTH_TIMING).toEqual({ checkMs: 10_000, renewMs: 45_000, revokeMs: 5_000, refreshLeadMs: 60_000 });
});

it('renews a token once it is inside the 60000 ms lead before expiry', () => {
  const expiresAt = 1_000_000;
  expect(renewalDue(expiresAt, expiresAt - 60_001)).toBe(false);
  expect(renewalDue(expiresAt, expiresAt - 60_000)).toBe(true);
  expect(renewalDue(expiresAt, expiresAt + 5)).toBe(true);
});

it('remembers a refused scope so repeated calls do not re-prompt', () => {
  const refusals = new ScopeRefusals();
  expect(refusals.isRefused('mail', 'mail.send')).toBe(false);
  refusals.refuse('mail', 'mail.send');
  expect(refusals.isRefused('mail', 'mail.send')).toBe(true);
  expect(refusals.isRefused('mail', 'mail.read')).toBe(false);
  expect(refusals.isRefused('calendar', 'mail.send')).toBe(false);
});
