import { it, expect } from 'vitest';
import { latestFailure } from '../src/turn-notice';

// Batch 25 D2: the turn notice comes from the latest failed turn, not the first rate-limited one in the list.
it('the notice is taken from the latest failed message, not the earliest rate-limited one', () => {
  const messages = [
    { id: 'a', status: 'error', errorReason: 'rate_limited', createdAt: 1 },
    { id: 'b', status: 'complete', createdAt: 2 },
    { id: 'c', status: 'error', errorReason: undefined, createdAt: 5 },
  ];
  expect(latestFailure(messages)?.id).toBe('c');
});

it('a later rate-limited failure is the one named', () => {
  const messages = [
    { id: 'a', status: 'error', errorReason: undefined, createdAt: 1 },
    { id: 'b', status: 'error', errorReason: 'rate_limited', createdAt: 9 },
  ];
  expect(latestFailure(messages)?.id).toBe('b');
});

it('no failed message gives no notice source', () => {
  expect(latestFailure([{ id: 'a', status: 'complete', createdAt: 1 }])).toBeUndefined();
});
