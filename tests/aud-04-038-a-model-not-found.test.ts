import { it, expect } from 'vitest';
import { providerErrorClass } from '../server/provider-error-class';

// Spec file 04 row (AUD-04-038), slice A: model not found is HTTP 410, or a message that names an unrecognized model
// identifier. The message reading (a model word with not found, does not exist, unknown or unrecognized) is my reading;
// the spec gives only the phrase.
it('HTTP 410 is model not found', () => {
  expect(providerErrorClass({ status: 410, message: '' })).toBe('model-not-found');
});

it('a message naming an unrecognized model identifier is model not found', () => {
  expect(providerErrorClass({ message: 'The model "gpt-x" does not exist or you do not have access to it.' })).toBe('model-not-found');
  expect(providerErrorClass({ message: 'Unrecognized model identifier: claude-9' })).toBe('model-not-found');
  expect(providerErrorClass({ message: 'Unknown model: foo' })).toBe('model-not-found');
});

it('an unrelated message is not model not found', () => {
  expect(providerErrorClass({ message: 'Rate limit reached for requests' })).toBe('other');
});
