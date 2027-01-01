/** Only server-authored, non-secret validation messages may cross the API/runtime boundary. */
export class PublicError extends Error {}
/** A provider HTTP refusal: the public text plus a reason code the screen can act on. */
export class ProviderError extends PublicError {
  constructor(
    message: string,
    // AUD-04-038-B: 'model_not_found' is HTTP 410; failover treats it as 'other' (no failover rule in the spec).
    readonly reason: 'rate_limited' | 'auth' | 'unavailable' | 'model_not_found' | 'other',
    /** The provider's display name, for the one plain sentence the screen shows. */
    readonly provider?: string,
    /** A limit refusal: 'rate' (too many requests) or 'usage' (quota or plan exhausted). */
    readonly limit?: 'rate' | 'usage',
  ) {
    super(message);
  }
  /** Wait the provider asked for (Retry-After, 429 or 503 only). Never shown. No consumer yet: the cooldown hold (AUD-04-081) reads it. */
  retryAfterMs?: number;
}
/** The saved provider session could not be reopened even after one resume. Shown to the owner as is. */
export class SessionUnavailableError extends PublicError {}
/** A capability refusal, not a transient provider failure. */
export class ToollessUnsupportedError extends PublicError {}
export function publicMessage(error: unknown) {
  return error instanceof PublicError
    ? error.message
    : 'Operation failed. Check configuration and try again.';
}

/** Control flow: the persisted question pauses this turn, not a provider failure. */
export class QuestionPendingError extends Error {
  constructor(readonly questionId: string) {
    super('Waiting for your answer');
  }
}
