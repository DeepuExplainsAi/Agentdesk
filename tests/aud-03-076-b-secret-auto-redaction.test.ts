import { it, expect, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { clearSecretValues, redactSecrets } from '../server/secret-redaction';

// Spec file 03 row 159 (AUD-03-076), slice B: every decrypted secret is registered for global redaction, so a
// provider token that is read once never appears in later text that passes through the redaction engine.
beforeEach(() => clearSecretValues());

it('a decrypted provider secret is registered for redaction on read', () => {
  const secrets = new Secrets(new Store(mkdtempSync(join(tmpdir(), 'ad-076b-'))));
  secrets.set('provider-acme', 'sk-live-abc123XYZ');
  clearSecretValues();
  expect(redactSecrets('echo sk-live-abc123XYZ')).toBe('echo sk-live-abc123XYZ');
  expect(secrets.get('provider-acme')).toBe('sk-live-abc123XYZ');
  expect(redactSecrets('echo sk-live-abc123XYZ')).toBe('echo [redacted]');
});

it('a missing secret registers nothing and an empty secret does not throw', () => {
  const secrets = new Secrets(new Store(mkdtempSync(join(tmpdir(), 'ad-076b-'))));
  expect(secrets.get('pool-missing')).toBeUndefined();
  secrets.set('pool-empty', '');
  expect(secrets.get('pool-empty')).toBe('');
  expect(redactSecrets('plain text')).toBe('plain text');
});
