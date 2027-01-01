import { it, expect } from 'vitest';
import { VERIFY_MAX_FRAMES, VERIFY_CHECK_BUDGET_MS, VERIFY_TOTAL_WAIT_MS, VERIFY_POLL_MS, framesToScan, waitLimitMs } from '../server/verification-scan';

// AUD-04-067-A: before a snapshot fails or times out, the page inspector scans up to 12 frames, each check within a
// 1000 ms budget, across a 15000 ms total window polled every 1000 ms. Non-interactive pages get a 3000 ms pass
// allowance, and a click transition gets 6000 ms.
it('the scan constants match the spec', () => {
  expect(VERIFY_MAX_FRAMES).toBe(12);
  expect(VERIFY_CHECK_BUDGET_MS).toBe(1_000);
  expect(VERIFY_TOTAL_WAIT_MS).toBe(15_000);
  expect(VERIFY_POLL_MS).toBe(1_000);
});

it('at most 12 frames are scanned', () => {
  expect(framesToScan(3)).toBe(3);
  expect(framesToScan(12)).toBe(12);
  expect(framesToScan(40)).toBe(12);
});

it('the wait limit depends on the kind of page', () => {
  expect(waitLimitMs('interactive')).toBe(15_000);
  expect(waitLimitMs('non_interactive')).toBe(3_000);
  expect(waitLimitMs('click_transition')).toBe(6_000);
});
