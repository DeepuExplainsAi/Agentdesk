/** Only server-authored, non-secret validation messages may cross the API/runtime boundary. */
export class PublicError extends Error {}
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
