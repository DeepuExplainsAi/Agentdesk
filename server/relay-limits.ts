// Spec file 01, section 6.1 row 14: relay, proxy auth and Action-Tap limits. Pure.
export const RELAY_MAX_SOCKETS = 256;
export const PROXY_AUTH_RETRY_CAP = 8;
export const PASSWORD_PIPE_POLL_MS = 500;
export const ACTION_TAP_REQUEST_LIMIT = 1024 * 1024;
export const ACTION_TAP_RESPONSE_LIMIT = 32 * 1024 * 1024;

/** openSockets is the count already open; a new socket is allowed while fewer than the maximum are open. */
export function relaySocketAllowed(openSockets: number): boolean {
  return openSockets < RELAY_MAX_SOCKETS;
}

/** retriesDone is how many auth retries have already been used. */
export function proxyAuthRetryAllowed(retriesDone: number): boolean {
  return retriesDone < PROXY_AUTH_RETRY_CAP;
}

export function actionTapOk(direction: 'request' | 'response', bytes: number): boolean {
  const limit = direction === 'request' ? ACTION_TAP_REQUEST_LIMIT : ACTION_TAP_RESPONSE_LIMIT;
  return bytes <= limit;
}
