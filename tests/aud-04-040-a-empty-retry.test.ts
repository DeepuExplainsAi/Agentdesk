import { it, expect } from 'vitest';
import { EMPTY_ANSWER_SILENT_RETRIES, silentRetryAllowed } from '../server/empty-answer-retry';

// AUD-04-040-A: an empty provider answer (no text, no tool calls) gets one automatic silent retry before the failure
// is surfaced. The policy allows one retry and refuses a second.
it('names one silent retry', () => {
  expect(EMPTY_ANSWER_SILENT_RETRIES).toBe(1);
});

it('allows the first retry and refuses the second', () => {
  expect(silentRetryAllowed(0)).toBe(true);
  expect(silentRetryAllowed(1)).toBe(false);
});
