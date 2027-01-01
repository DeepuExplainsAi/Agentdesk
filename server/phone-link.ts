import { createCipheriv, createDecipheriv, randomBytes, randomInt } from 'node:crypto';

// Spec file 00, row 245: linked-phone state machine. Pure logic; the socket runtime is a separate, live part.
// States: unpaired -> pairing -> linked -> revoked. A pairing code lasts five minutes.

export const PAIRING_TTL_MS = 5 * 60_000;
export type PhoneLinkState = 'unpaired' | 'pairing' | 'linked' | 'revoked';

export function sealLinkKey(linkKey: string, storeKey: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', storeKey, iv);
  const data = Buffer.concat([cipher.update(linkKey, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
}

export function openLinkKey(sealed: string, storeKey: Buffer): string {
  const [iv, tag, data] = sealed.split('.').map((part) => Buffer.from(part, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', storeKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

/** `initial` restores a saved state; a pairing code is never restored (it lives only in memory). */
export function createPhoneLink(initial: PhoneLinkState = 'unpaired') {
  let state: PhoneLinkState = initial === 'pairing' ? 'unpaired' : initial;
  let code = '';
  let expires = 0;
  return {
    get state() {
      return state;
    },
    startPairing(now: number) {
      if (state === 'linked') throw new Error('Phone is already linked');
      code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      expires = now + PAIRING_TTL_MS;
      state = 'pairing';
      return { code, expiresAt: expires };
    },
    confirm(candidate: string, linkKey: string, now: number) {
      if (state !== 'pairing') throw new Error('Link is not pairing');
      if (now > expires) throw new Error('Pairing code expired');
      if (candidate !== code) throw new Error('Invalid pairing code');
      if (!linkKey) throw new Error('Invalid link key');
      state = 'linked';
      code = '';
      return { state };
    },
    revoke() {
      state = 'revoked';
      code = '';
    },
  };
}
