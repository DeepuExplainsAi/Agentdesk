import { it, expect, beforeEach } from 'vitest';
import { registerSecretValue, redactSecrets, clearSecretValues } from '../server/secret-redaction';

// Spec file 00 row 134 (AUD-01-044): per-agent secrets are registered in a global redaction engine. Registered values
// are replaced in any text the engine redacts. Longer values are replaced first, so a short secret inside a longer
// one does not leave a fragment behind.
beforeEach(() => clearSecretValues());

it('replaces a registered value wherever it appears', () => {
  registerSecretValue('sk-test-0123456789');
  expect(redactSecrets('key=sk-test-0123456789 and again sk-test-0123456789')).toBe('key=[redacted] and again [redacted]');
});

it('leaves text without a registered value unchanged', () => {
  registerSecretValue('sk-test-0123456789');
  expect(redactSecrets('nothing here')).toBe('nothing here');
});

it('replaces the longer value first when one contains another', () => {
  registerSecretValue('abc');
  registerSecretValue('abcdef');
  expect(redactSecrets('abcdef')).toBe('[redacted]');
});

it('refuses an empty value, since it would match everywhere', () => {
  expect(() => registerSecretValue('')).toThrow();
});

it('clearing removes every registered value', () => {
  registerSecretValue('sk-test-0123456789');
  clearSecretValues();
  expect(redactSecrets('sk-test-0123456789')).toBe('sk-test-0123456789');
});
