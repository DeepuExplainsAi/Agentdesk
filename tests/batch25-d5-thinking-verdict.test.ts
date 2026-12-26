import { it, expect } from 'vitest';
// @ts-expect-error plain .mjs helper
import { thinkingVerdict } from '../scripts/r19-21/thinking-verdict.mjs';

// Batch 25 D5: every recorded check is in the thinking check's pass condition, not only some of them.
const good = {
  openedFirst: false,
  reasonVisible: true,
  reasonMatches: true,
  afterOpenReload: true,
  afterClosedReload: false,
  answerVisible: true,
  savedCollapsed: true,
};

it('all recorded checks pass gives a pass', () => {
  expect(thinkingVerdict(good)).toBe(true);
});

it('a reasoning text that does not match fails the check, even when the rest pass', () => {
  expect(thinkingVerdict({ ...good, reasonMatches: false })).toBe(false);
});

it('a saved state that is still open after collapse fails the check', () => {
  expect(thinkingVerdict({ ...good, savedCollapsed: false })).toBe(false);
});

it('an answer that is not visible in any state fails the check', () => {
  expect(thinkingVerdict({ ...good, answerVisible: false })).toBe(false);
});
