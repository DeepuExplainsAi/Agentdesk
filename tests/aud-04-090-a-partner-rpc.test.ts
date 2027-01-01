import { it, expect } from 'vitest';
import { PARTNER_MEDIA, partnerCallTimedOut } from '../server/partner-media-timing';

// AUD-04-090-A: external partner media providers. A single call is bounded at 120000 ms.
it('names the partner media RPC timeout', () => {
  expect(PARTNER_MEDIA.singleCallMs).toBe(120_000);
});

it('times out a single partner call at 120000 ms', () => {
  expect(partnerCallTimedOut(0, 119_999)).toBe(false);
  expect(partnerCallTimedOut(0, 120_000)).toBe(true);
});
