import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, createPrivateKey, createPublicKey, diffieHellman } from 'node:crypto';
import { MessengerStore, ensureIdentityKeys } from '../server/messenger-store';

// Spec file 03 section 1.3 (AUD-01-095), slice D: the identity key and the signed pre-key are X25519 key pairs, made
// once and stored sealed under the (type, id) keys. A second call keeps the same keys.
it('creates the identity and signed pre-key once, as X25519 pairs whose private halves stay sealed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-identity-'));
  const file = join(dir, 'm.db');
  try {
    const store = new MessengerStore(file, randomBytes(32));
    const first = ensureIdentityKeys(store);
    const second = ensureIdentityKeys(store);
    expect(second.identityPublic).toEqual(first.identityPublic);
    expect(second.signedPreKeyPublic).toEqual(first.signedPreKeyPublic);

    const priv = createPrivateKey({ key: store.getRatchetKey('identity', 'self')!, format: 'der', type: 'pkcs8' });
    expect(priv.asymmetricKeyType).toBe('x25519');
    const pub = createPublicKey(priv);
    expect(pub.export({ format: 'der', type: 'spki' }).equals(first.identityPublic)).toBe(true);

    // The two X25519 keys can agree on a shared secret (they are a usable key pair, not random bytes).
    const other = createPrivateKey({ key: store.getRatchetKey('signed-pre-key', 'self')!, format: 'der', type: 'pkcs8' });
    expect(diffieHellman({ privateKey: priv, publicKey: createPublicKey(other) }).length).toBe(32);
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
