// Spec file 04 row (AUD-04-038), slice A: provider error classes from the status and the message text. Pure.
// Model not found: HTTP 410, or a message naming an unrecognized model identifier. The message wording is a reading of the
// spec's phrase; the spec does not list the words.
export type ProviderErrorClass = 'model-not-found' | 'other';

const MODEL_NOT_FOUND = /\bmodel\b[^.]{0,80}?\b(not found|does not exist|unknown|unrecognized)\b|\b(unrecognized|unknown) model\b/i;

export function providerErrorClass(input: { status?: number; message: string }): ProviderErrorClass {
  if (input.status === 410) return 'model-not-found';
  if (MODEL_NOT_FOUND.test(input.message)) return 'model-not-found';
  return 'other';
}

// AUD-04-041-A: a safety filter or content policy refusal. The routing to the safety rollback is a later slice.
const CONTENT_BLOCKED = /content[_ ]filter|content[_ ]policy|safety (filter|system|block|violation)|blocked by safety/i;

export function isContentBlocked(message: string): boolean {
  return CONTENT_BLOCKED.test(message);
}

/** AUD-04-038-C: the reason for a non-HTTP provider error, from its message text only. */
export function providerReasonFromText(message: string): 'model_not_found' | 'other' {
  return providerErrorClass({ message }) === 'model-not-found' ? 'model_not_found' : 'other';
}
