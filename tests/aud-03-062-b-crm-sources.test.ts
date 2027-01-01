import { describe, it, expect } from 'vitest';
import { SYNC_SOURCE_SCHEMA, IGNORED_REF_SCHEMA } from '../server/crm-sources-bounds';

// Spec file 03 row 062: source id 32 characters; test mode 0 or 1; account label up to 200; masked key hint up to 8;
// state one of syncing, ok, error; error code one of invalid-key, permission, rate-limited, or null.
// Ignored refs hold the source reference that a deleted synced record must not re-import.
const base = { id: 'a'.repeat(32), kind: 'stripe', testMode: 0, accountLabel: 'Main', state: 'ok', errorCode: null };

describe('AUD-03-062-B CRM sync source bounds', () => {
  it('accepts a valid sync source', () => {
    expect(SYNC_SOURCE_SCHEMA.safeParse(base).success).toBe(true);
  });

  it('requires a 32-character id', () => {
    expect(SYNC_SOURCE_SCHEMA.safeParse({ ...base, id: 'short' }).success).toBe(false);
  });

  it('limits test mode to 0 or 1 and the account label to 200 characters', () => {
    expect(SYNC_SOURCE_SCHEMA.safeParse({ ...base, testMode: 2 }).success).toBe(false);
    expect(SYNC_SOURCE_SCHEMA.safeParse({ ...base, accountLabel: 'x'.repeat(201) }).success).toBe(false);
  });

  it('limits the masked key hint to 8 characters', () => {
    expect(SYNC_SOURCE_SCHEMA.safeParse({ ...base, maskedKeyHint: '1234abcd' }).success).toBe(true);
    expect(SYNC_SOURCE_SCHEMA.safeParse({ ...base, maskedKeyHint: '123456789' }).success).toBe(false);
  });

  it('accepts only the listed states and error codes', () => {
    expect(SYNC_SOURCE_SCHEMA.safeParse({ ...base, state: 'syncing' }).success).toBe(true);
    expect(SYNC_SOURCE_SCHEMA.safeParse({ ...base, state: 'paused' }).success).toBe(false);
    expect(SYNC_SOURCE_SCHEMA.safeParse({ ...base, errorCode: 'rate-limited' }).success).toBe(true);
    expect(SYNC_SOURCE_SCHEMA.safeParse({ ...base, errorCode: 'timeout' }).success).toBe(false);
  });

  it('keeps an ignored source reference as a non-empty key', () => {
    expect(IGNORED_REF_SCHEMA.safeParse({ sourceRef: 'cust_123' }).success).toBe(true);
    expect(IGNORED_REF_SCHEMA.safeParse({ sourceRef: '' }).success).toBe(false);
  });
});
