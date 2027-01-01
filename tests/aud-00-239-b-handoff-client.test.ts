import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encryptHandoff, decryptHandoff, startSecretHandoffServer, requestHandoffSecret } from '../server/secret-handoff';

// Spec file 00 row 239 (AUD-00-239): the paired extension decrypts the reply with the key derived from its device token.
const TOKEN = 'device-token-paired-0001';

it('decrypts a sealed secret with the paired device token', () => {
  const sealed = encryptHandoff('vault-password-123', TOKEN);
  expect(decryptHandoff(sealed, TOKEN)).toBe('vault-password-123');
});

it('refuses to decrypt with another token', () => {
  const sealed = encryptHandoff('vault-password-123', TOKEN);
  expect(() => decryptHandoff(sealed, 'some-other-token-0002')).toThrow();
});

it('refuses a tampered ciphertext', () => {
  const sealed = encryptHandoff('vault-password-123', TOKEN);
  const data = Buffer.from(sealed.data, 'base64');
  data[0] ^= 0xff;
  expect(() => decryptHandoff({ ...sealed, data: data.toString('base64') }, TOKEN)).toThrow();
});

it('requests a secret over the local socket and decrypts it; refuses unpaired tokens and unknown ids', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-handoff-'));
  const path = join(dir, 'h.sock');
  const server = await startSecretHandoffServer({
    path,
    isPaired: (token) => token === TOKEN,
    lookup: (id) => (id === 'login-1' ? 'hunter2-secret' : undefined),
  });
  try {
    expect(await requestHandoffSecret({ path, id: 'login-1', token: TOKEN })).toBe('hunter2-secret');
    await expect(requestHandoffSecret({ path, id: 'login-1', token: 'not-paired-token-0003' })).rejects.toThrow(
      'Device not paired',
    );
    await expect(requestHandoffSecret({ path, id: 'missing', token: TOKEN })).rejects.toThrow('Item not found');
  } finally {
    await server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
