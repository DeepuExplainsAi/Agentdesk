// Spec file 03 row 162 (AUD-03-079-A): typed messaging credential envelope per connection. Each credential field is one
// sealed secret (so a decrypted credential is registered for redaction on its own); the display name is public metadata
// kept in the store and never registered. The total of the sealed values is capped at 256 KiB.
import type { Store } from './db';
import type { Secrets } from './secrets';

export const MESSAGING_ENVELOPE_BYTES = 256 * 1024;
export const MESSAGING_CREDENTIAL_FIELDS = ['botToken', 'appSecret', 'signingSecret', 'webhookVerifyKey'] as const;
export type MessagingCredentialField = (typeof MESSAGING_CREDENTIAL_FIELDS)[number];

export type MessagingCredentials = {
  connectionId: string;
  displayName: string;
  credentials: Partial<Record<MessagingCredentialField, string>>;
};

const fieldSecretId = (connectionId: string, field: string) => `messaging-cred-${connectionId}-${field}`;

export function saveMessagingCredentials(store: Store, secrets: Secrets, input: MessagingCredentials): void {
  if (!input.connectionId) throw new Error('Connection identifier is required');
  if (!input.displayName || input.displayName.length > 80) throw new Error('Display name is required (up to 80 characters)');
  const fields = Object.keys(input.credentials);
  let total = 0;
  for (const field of fields) {
    if (!(MESSAGING_CREDENTIAL_FIELDS as readonly string[]).includes(field))
      throw new Error(`${field} is not a messaging credential field`);
    const value = input.credentials[field as MessagingCredentialField] ?? '';
    if (!value) throw new Error(`${field} must not be empty`);
    total += Buffer.byteLength(value, 'utf8');
  }
  if (total > MESSAGING_ENVELOPE_BYTES) throw new Error('Messaging credential envelope exceeds 256 KiB');
  const previous = store.get<{ fields: string[] }>('messagingCredentials', input.connectionId);
  for (const field of previous?.fields ?? [])
    if (!fields.includes(field)) secrets.remove(fieldSecretId(input.connectionId, field));
  for (const field of fields)
    secrets.set(fieldSecretId(input.connectionId, field), input.credentials[field as MessagingCredentialField]!);
  store.put('messagingCredentials', { id: input.connectionId, displayName: input.displayName, fields });
}

export function loadMessagingCredentials(store: Store, secrets: Secrets, connectionId: string): MessagingCredentials | undefined {
  const row = store.get<{ displayName: string; fields: string[] }>('messagingCredentials', connectionId);
  if (!row) return undefined;
  const credentials: Partial<Record<MessagingCredentialField, string>> = {};
  for (const field of row.fields) {
    const value = secrets.get(fieldSecretId(connectionId, field));
    if (value !== undefined) credentials[field as MessagingCredentialField] = value;
  }
  return { connectionId, displayName: row.displayName, credentials };
}
