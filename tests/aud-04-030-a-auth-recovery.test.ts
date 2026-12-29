import { it, expect } from 'vitest';
import { authFailureAction, TRANSPARENT_REFRESH_CYCLES } from '../server/auth-recovery';

// AUD-04-030-A: authentication failure. An HTTP 401, an invalid key, or an expired token signature gets one transparent
// token refresh cycle; a second failure after that is an authentication failure. HTTP 403 is a permission refusal, not
// handled here.
it('names one transparent refresh cycle', () => {
  expect(TRANSPARENT_REFRESH_CYCLES).toBe(1);
});

it('refreshes once on a 401, then fails as an authentication failure', () => {
  expect(authFailureAction(401, 0)).toBe('refresh');
  expect(authFailureAction(401, 1)).toBe('fail-auth');
});

it('treats an expired token signature the same as a 401', () => {
  expect(authFailureAction('expired-token', 0)).toBe('refresh');
  expect(authFailureAction('expired-token', 1)).toBe('fail-auth');
  expect(authFailureAction('invalid-key', 0)).toBe('refresh');
});

it('does not refresh for other statuses', () => {
  expect(authFailureAction(403, 0)).toBe('not-auth');
  expect(authFailureAction(500, 0)).toBe('not-auth');
});
