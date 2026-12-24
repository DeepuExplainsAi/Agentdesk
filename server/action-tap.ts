// Spec file 01 row 14 (AUD-01-073-D): size caps for the desktop automation action tap. Pure.
// Only the caps are built here; the redaction and audit rules for tapped requests are not in the spec and are not built.
export const ACTION_TAP_LIMITS = {
  requestBytes: 1024 * 1024,
  responseBytes: 32 * 1024 * 1024,
} as const;

export function checkActionTapBody(
  direction: 'request' | 'response',
  bytes: number,
): { ok: boolean } {
  const cap =
    direction === 'request' ? ACTION_TAP_LIMITS.requestBytes : ACTION_TAP_LIMITS.responseBytes;
  return { ok: bytes <= cap };
}
