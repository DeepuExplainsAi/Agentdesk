import { it, expect } from 'vitest';
import { closeCodeAction, homeNodeDegraded, HOME_NODE_DEGRADED_MS } from '../server/socket-close-codes';

// AUD-04-060-A: WebSocket close handling. Session resume refusals (1003, 1008, 1009) discard the cached resume grant and
// request a fresh ticket. Try Again Later (1013) runs the full backoff without counting as a permanent credential failure.
// A home node that has failed for more than 30 minutes is marked degraded.
it('maps resume refusals to a fresh ticket and 1013 to a backoff that is not a credential failure', () => {
  expect(closeCodeAction(1003)).toBe('fresh-ticket');
  expect(closeCodeAction(1008)).toBe('fresh-ticket');
  expect(closeCodeAction(1009)).toBe('fresh-ticket');
  expect(closeCodeAction(1013)).toBe('backoff-not-credential');
  expect(closeCodeAction(1000)).toBe('default');
});

it('marks a home node degraded only after more than 30 minutes of failure', () => {
  expect(HOME_NODE_DEGRADED_MS).toBe(1_800_000);
  const since = 5_000_000;
  expect(homeNodeDegraded(since, since + 1_800_000)).toBe(false);
  expect(homeNodeDegraded(since, since + 1_800_001)).toBe(true);
});
