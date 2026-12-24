import { it, expect } from 'vitest';
import { randomBytes } from 'node:crypto';
import { sealRow, openRow } from '../server/row-seal';

// Spec file 03, row 007: every stored blob is sealed with AES-256-GCM, and the additional authenticated data binds
// the owning table as well as the row id, so a sealed value cannot be moved to another table or row.
const key = randomBytes(32);

it('round-trips a sealed row value', () => {
  const sealed = sealRow(key, 'documents', 'doc-1', '{"title":"plan"}');
  expect(openRow(key, 'documents', 'doc-1', sealed)).toBe('{"title":"plan"}');
});

it('refuses a sealed value opened under another table', () => {
  const sealed = sealRow(key, 'documents', 'doc-1', 'secret text');
  expect(() => openRow(key, 'messages', 'doc-1', sealed)).toThrow();
});

it('refuses a sealed value opened under another row id', () => {
  const sealed = sealRow(key, 'documents', 'doc-1', 'secret text');
  expect(() => openRow(key, 'documents', 'doc-2', sealed)).toThrow();
});

it('refuses a tampered value', () => {
  const sealed = sealRow(key, 'documents', 'doc-1', 'secret text');
  const bytes = Buffer.from(sealed, 'base64');
  bytes[bytes.length - 1] ^= 0x01;
  expect(() => openRow(key, 'documents', 'doc-1', bytes.toString('base64'))).toThrow();
});

it('uses a fresh IV, so two seals of the same text differ', () => {
  expect(sealRow(key, 'documents', 'doc-1', 'same')).not.toBe(
    sealRow(key, 'documents', 'doc-1', 'same'),
  );
});

it('refuses a key that is not 32 bytes', () => {
  expect(() => sealRow(randomBytes(16), 'documents', 'doc-1', 'x')).toThrow(/32-byte/);
});
