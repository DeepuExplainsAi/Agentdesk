// AUD-04-034-A: HTTP status families. Pure.
export type HttpFailureKind =
  | 'auth-invalid'
  | 'permission'
  | 'timeout'
  | 'model-not-found'
  | 'rate-limit'
  | 'provider-unavailable'
  | 'other';

export function httpFailureKind(status: number): HttpFailureKind {
  if (status === 401) return 'auth-invalid';
  if (status === 403) return 'permission';
  if (status === 408 || status === 504) return 'timeout';
  if (status === 410) return 'model-not-found';
  if (status === 429 || status === 503) return 'rate-limit';
  if (status >= 500 && status <= 599) return 'provider-unavailable';
  return 'other';
}
