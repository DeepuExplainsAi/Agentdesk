import { it, expect } from 'vitest';
import { createPhoneLink, sealLinkKey, openLinkKey } from '../server/phone-link';

// Spec file 00, row 245 (Phone-Linked WebSocket Session Bridge Driver): a link moves through
// pairing -> linked -> revoked. The linked key is stored encrypted and opens only with the store key.
it('moves through pairing, linked and revoked, and refuses an invalid transition', () => {
  const link = createPhoneLink();
  expect(link.state).toBe('unpaired');
  const code = link.startPairing(Date.now());
  expect(code.code).toMatch(/^\d{6}$/);
  expect(link.state).toBe('pairing');
  link.confirm(code.code, 'phone-key-1', Date.now());
  expect(link.state).toBe('linked');
  link.revoke();
  expect(link.state).toBe('revoked');
  expect(() => link.confirm(code.code, 'phone-key-2', Date.now())).toThrow(/not pairing/i);
});

it('rejects a wrong pairing code and an expired pairing code', () => {
  const link = createPhoneLink();
  const code = link.startPairing(1000);
  expect(() => link.confirm('000000', 'k', 1001)).toThrow(/invalid/i);
  expect(link.state).toBe('pairing');
  const later = createPhoneLink();
  const old = later.startPairing(1000);
  expect(() => later.confirm(old.code, 'k', 1000 + 5 * 60_000 + 1)).toThrow(/expired/i);
  expect(code.code.length).toBe(6);
});

it('seals the link key with the store key; the stored value is not the key', () => {
  const storeKey = Buffer.alloc(32, 7);
  const sealed = sealLinkKey('phone-key-1', storeKey);
  expect(sealed).not.toContain('phone-key-1');
  expect(openLinkKey(sealed, storeKey)).toBe('phone-key-1');
  expect(() => openLinkKey(sealed, Buffer.alloc(32, 8))).toThrow();
});
