import { it, expect, beforeEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { clearSecretValues, redactSecrets } from '../server/secret-redaction';
import {
  MESSAGING_ENVELOPE_BYTES,
  MESSAGING_CREDENTIAL_FIELDS,
  saveMessagingCredentials,
  loadMessagingCredentials,
} from '../server/messaging-credentials';

// Spec file 03 row 162 (AUD-03-079), slice A: a typed messaging credential envelope per connection. Bot tokens, app
// secrets, signing secrets and webhook verification keys are sealed; the display name is public and is never
// registered for redaction. The envelope is capped at 256 KiB.
beforeEach(() => clearSecretValues());

const fresh = () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-079a-')));
  return { store, secrets: new Secrets(store) };
};

it('the envelope holds the four spec credential fields', () => {
  expect([...MESSAGING_CREDENTIAL_FIELDS]).toEqual(['botToken', 'appSecret', 'signingSecret', 'webhookVerifyKey']);
  expect(MESSAGING_ENVELOPE_BYTES).toBe(256 * 1024);
});

it('an unknown credential field is refused', () => {
  const { store, secrets } = fresh();
  expect(() =>
    saveMessagingCredentials(store, secrets, { connectionId: 'c1', displayName: 'Ops', credentials: { password: 'x' } as Record<string, string> }),
  ).toThrow(/not a messaging credential/);
});

it('the envelope total is capped at 256 KiB', () => {
  const { store, secrets } = fresh();
  const big = 'b'.repeat(200 * 1024);
  expect(() =>
    saveMessagingCredentials(store, secrets, {
      connectionId: 'c1',
      displayName: 'Ops',
      credentials: { botToken: big, appSecret: big },
    }),
  ).toThrow(/256 KiB/);
  saveMessagingCredentials(store, secrets, { connectionId: 'c1', displayName: 'Ops', credentials: { botToken: 'ok' } });
  expect(loadMessagingCredentials(store, secrets, 'c1')?.credentials.botToken).toBe('ok');
});

it('the display name stays plaintext and out of redaction; each credential is redacted once read', () => {
  const { store, secrets } = fresh();
  saveMessagingCredentials(store, secrets, {
    connectionId: 'c1',
    displayName: 'Ops Channel',
    credentials: { botToken: 'bot-TOKEN-79-abc', signingSecret: 'sign-79-xyz' },
  });
  const loaded = loadMessagingCredentials(store, secrets, 'c1');
  expect(loaded?.displayName).toBe('Ops Channel');
  expect(loaded?.credentials).toEqual({ botToken: 'bot-TOKEN-79-abc', signingSecret: 'sign-79-xyz' });
  expect(redactSecrets('channel Ops Channel token bot-TOKEN-79-abc')).toBe('channel Ops Channel token [redacted]');
  expect(redactSecrets('sign sign-79-xyz')).toBe('sign [redacted]');
});

it('removing a field deletes its sealed value; the old chat- connection keys are not touched', () => {
  const { store, secrets } = fresh();
  secrets.set('chat-c1', 'legacy-chat-token');
  saveMessagingCredentials(store, secrets, {
    connectionId: 'c1',
    displayName: 'Ops',
    credentials: { botToken: 'a', appSecret: 'b' },
  });
  saveMessagingCredentials(store, secrets, { connectionId: 'c1', displayName: 'Ops', credentials: { botToken: 'a' } });
  expect(secrets.get('messaging-cred-c1-appSecret')).toBeUndefined();
  expect(secrets.get('chat-c1')).toBe('legacy-chat-token');
});
