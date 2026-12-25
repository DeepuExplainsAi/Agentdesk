// Spec file 03 row 249 (AUD-03-115-A): which turn failures fail over to the next untried backup model, and which one halts.
// Quota, capacity, network, timeout, auth and empty answers fail over. A severe safety policy refusal bypasses failover, reverts
// tentative edits within 10 seconds, and halts. Anything unclassified does not fail over.
export type FailoverCause = 'quota' | 'capacity' | 'network' | 'timeout' | 'auth' | 'empty' | 'safety' | 'other';

export type FailoverDecision = { failover: boolean; revertWithinMs: number | null; halt: boolean };

const SAFETY_REVERT_MS = 10_000;
const ELIGIBLE: ReadonlySet<FailoverCause> = new Set(['quota', 'capacity', 'network', 'timeout', 'auth', 'empty']);

export function failoverDecision(cause: FailoverCause): FailoverDecision {
  if (cause === 'safety') return { failover: false, revertWithinMs: SAFETY_REVERT_MS, halt: true };
  return { failover: ELIGIBLE.has(cause), revertWithinMs: null, halt: false };
}

const TIMEOUT_CODES = new Set(['ETIMEDOUT', 'ESOCKETTIMEDOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT']);
const NETWORK_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ECONNABORTED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EPIPE',
  'UND_ERR_SOCKET',
]);

/** Maps a provider error reason (from providerErrorReason) or a transport error code to a failover cause. */
export function causeFromProviderError(input: { reason?: string; code?: string }): FailoverCause {
  if (input.reason === 'rate_limited') return 'quota';
  if (input.reason === 'unavailable') return 'capacity';
  if (input.reason === 'auth') return 'auth';
  if (input.code && TIMEOUT_CODES.has(input.code)) return 'timeout';
  if (input.code && NETWORK_CODES.has(input.code)) return 'network';
  return 'other';
}
