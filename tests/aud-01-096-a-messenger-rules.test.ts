import { it, expect } from 'vitest';
import { replyWindowOpen, parseApproval, MESSENGER, deliveryBackoffMs } from '../server/messenger-rules';

// AUD-01-096-A: cloud business messenger rules. Customer service replies are allowed for 24 hours after the customer's
// last message. Numbered text approvals (1, approve, yes; 2, deny, no) parse case-insensitively. Deliveries back off from
// 2 s to 60 s, doubling per attempt (the same interpretation as the other backoffs).
const HOUR = 3_600_000;

it('names the messenger limits', () => {
  expect(MESSENGER).toEqual({ replyWindowMs: 24 * HOUR, cacheMessages: 200, backoffMinMs: 2_000, backoffMaxMs: 60_000 });
});

it('keeps the reply window open inside 24 hours of the last customer message', () => {
  const last = 1_000_000_000;
  expect(replyWindowOpen(last, last + 23 * HOUR)).toBe(true);
  expect(replyWindowOpen(last, last + 25 * HOUR)).toBe(false);
  expect(replyWindowOpen(undefined, last)).toBe(false);
});

it('parses numbered text approvals', () => {
  expect(parseApproval('1')).toBe('approve');
  expect(parseApproval(' Approve ')).toBe('approve');
  expect(parseApproval('YES')).toBe('approve');
  expect(parseApproval('2')).toBe('deny');
  expect(parseApproval('no')).toBe('deny');
  expect(parseApproval('maybe')).toBeNull();
});

it('backs off deliveries from 2 s to 60 s', () => {
  expect([0, 1, 2, 3, 4, 8].map(deliveryBackoffMs)).toEqual([2_000, 4_000, 8_000, 16_000, 32_000, 60_000]);
});
