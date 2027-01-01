// AUD-04-030-A: authentication failure recovery. Pure.
export const TRANSPARENT_REFRESH_CYCLES = 1;

export type AuthFailure = number | 'expired-token' | 'invalid-key';
export type AuthAction = 'refresh' | 'fail-auth' | 'not-auth';

/** A 401, an invalid key, or an expired token signature gets one transparent refresh; the next failure is final. */
export function authFailureAction(failure: AuthFailure, refreshesTried: number): AuthAction {
  const isAuth = failure === 401 || failure === 'expired-token' || failure === 'invalid-key';
  if (!isAuth) return 'not-auth';
  return refreshesTried < TRANSPARENT_REFRESH_CYCLES ? 'refresh' : 'fail-auth';
}
