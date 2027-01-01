// Spec file 03 row 249 (AUD-03-115-A): which turn failures fail over to the next untried backup model, and which one halts.
// Quota, capacity, network, timeout, auth and empty answers fail over. A severe safety policy refusal bypasses failover, reverts
// tentative edits within 10 seconds, and halts. Anything unclassified does not fail over.
import { PublicError } from './public-error';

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
  'EHOSTUNREACH',
  'ENETUNREACH',
]);

/** Maps a provider error reason (from providerErrorReason) or a transport error code to a failover cause. */
/** AUD-03-115-C: the error a provider call raises when it finishes with no text. Public text; reason 'empty'. */
export function emptyAnswerError(): PublicError & { reason: string } {
  return Object.assign(new PublicError('The provider returned an empty answer'), { reason: 'empty' });
}

export function causeFromProviderError(input: { reason?: string; code?: string }): FailoverCause {
  if (input.reason === 'empty') return 'empty';
  if (input.reason === 'rate_limited') return 'quota';
  if (input.reason === 'unavailable') return 'capacity';
  if (input.reason === 'auth') return 'auth';
  if (input.code && TIMEOUT_CODES.has(input.code)) return 'timeout';
  if (input.code && NETWORK_CODES.has(input.code)) return 'network';
  return 'other';
}

/**
 * Classifies a thrown provider or transport error for the backup cascade. The provider reason and transport code come first;
 * otherwise the HTTP status or refusal text in the message decides. Equivalent to the cascade's earlier rule for these failures.
 */
export function causeOfError(error: unknown): FailoverCause {
  const fields = (error ?? {}) as { reason?: unknown; code?: unknown; message?: unknown; name?: unknown; transportCause?: unknown };
  // AUD-04-036-A: a send failure that already carries its connection-level class.
  if (fields.transportCause === 'network' || fields.transportCause === 'timeout') return fields.transportCause;
  // AUD-03-115-D: an AbortSignal.timeout abort carries no transport code; its name marks the timeout.
  if (fields.name === 'TimeoutError') return 'timeout';
  const fromReason = causeFromProviderError({
    reason: typeof fields.reason === 'string' ? fields.reason : undefined,
    code: typeof fields.code === 'string' ? fields.code : undefined,
  });
  if (fromReason !== 'other') return fromReason;
  const message = typeof fields.message === 'string' ? fields.message : '';
  const status = /HTTP (\d{3})/.exec(message);
  if (status) {
    const code = Number(status[1]);
    if (code === 429) return 'quota';
    if (code === 401 || code === 403) return 'auth';
    // AUD-04-034-A: 408 and 504 are timeouts, failover-eligible as the spec's Timeout Failure row says.
    if (code === 408 || code === 504) return 'timeout';
    if (code >= 500 && code <= 599) return 'capacity';
  }
  if (/could not be reached|socket hang up/.test(message)) return 'network';
  return 'other';
}
