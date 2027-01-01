import { it, expect } from 'vitest';
import { isContentBlocked } from '../server/provider-error-class';

// Spec file 04 row (AUD-04-041), slice A: content blocked is a safety filter or content policy violation. The spec gives the
// class, not the wording; the phrases matched here are my reading (content filter, content policy, safety filter or
// system, blocked by safety).
it('a safety filter or content policy refusal is content blocked', () => {
  expect(isContentBlocked('Request blocked by the content filter.')).toBe(true);
  expect(isContentBlocked('content_policy_violation: input rejected')).toBe(true);
  expect(isContentBlocked('Output was blocked by safety system.')).toBe(true);
});

it('an unrelated failure is not content blocked', () => {
  expect(isContentBlocked('Rate limit reached')).toBe(false);
  expect(isContentBlocked('Model not found')).toBe(false);
});
