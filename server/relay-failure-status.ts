// AUD-04-066-A: HTTP status for a failed relayed tunnel. A refused proxy login answers 407; a blocked or unreachable
// upstream answers 502. Pure.
export type RelayFailure = 'login-refused' | 'blocked' | 'unreachable';

export function relayFailureStatus(kind: RelayFailure): string {
  return kind === 'login-refused' ? '407 Proxy Authentication Required' : '502 Bad Gateway';
}
