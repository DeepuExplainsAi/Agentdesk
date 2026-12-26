// Spec file 03, row 007 (AUD-03-007-A): AES-256-GCM sealing for stored row values. The additional authenticated data
// binds the owning table and the row id, so a sealed value cannot be moved to another table or row. Pure.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const IV_BYTES = 12;
const TAG_BYTES = 16;

function aad(table: string, id: string): Buffer {
  return Buffer.from(`${table}\u0000${id}`, 'utf8');
}

/** Seals plaintext as base64(iv || tag || ciphertext). A fresh 12-byte IV is drawn for every seal. */
export function sealRow(key: Buffer, table: string, id: string, plaintext: string): string {
  if (key.length !== 32) throw new Error('Row seal key must be a 32-byte key');
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(aad(table, id));
  const data = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

/** Opens a value sealed by sealRow. Throws when the table, the row id, or any byte does not match. */
export function openRow(key: Buffer, table: string, id: string, sealed: string): string {
  if (key.length !== 32) throw new Error('Row seal key must be a 32-byte key');
  const bytes = Buffer.from(sealed, 'base64');
  if (bytes.length < IV_BYTES + TAG_BYTES) throw new Error('Sealed row is too short');
  const iv = bytes.subarray(0, IV_BYTES);
  const tag = bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const data = bytes.subarray(IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(aad(table, id));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
