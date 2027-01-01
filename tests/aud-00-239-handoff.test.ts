import { it, expect } from 'vitest';
import { randomBytes, createDecipheriv, createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createConnection } from 'node:net';
import { encryptHandoff, startSecretHandoffServer } from '../server/secret-handoff';

// Spec file 00, row 239 (Password Manager Extra-Password Named-Pipe/Socket Server): a local socket hands an
// encrypted secret to a paired device. No device token, or a wrong one, gets nothing.
function decrypt(payload: { iv: string; tag: string; data: string }, deviceToken: string) {
  const key = createHash('sha256').update('agentdesk-handoff:' + deviceToken).digest();
  const d = createDecipheriv('aes-256-gcm', key, Buffer.from(payload.iv, 'base64'));
  d.setAuthTag(Buffer.from(payload.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(payload.data, 'base64')), d.final()]).toString('utf8');
}
function ask(path: string, line: object) {
  return new Promise<any>((resolve, reject) => {
    const sock = createConnection(path);
    let buf = '';
    sock.on('connect', () => sock.end(JSON.stringify(line) + '\n'));
    sock.on('data', (c) => (buf += c));
    sock.on('end', () => resolve(JSON.parse(buf || '{}')));
    sock.on('error', reject);
  });
}

it('encrypts a secret for the device so only that holder can read it', () => {
  const sealed = encryptHandoff('hunter2', 'device-token-x');
  expect(sealed.data).not.toContain('hunter2');
  expect(decrypt(sealed, 'device-token-x')).toBe('hunter2');
  const wrongDecrypt = (() => {
    try {
      const d = createDecipheriv('aes-256-gcm', createHash('sha256').update('agentdesk-handoff:other').digest(), Buffer.from(sealed.iv, 'base64'));
      d.setAuthTag(Buffer.from(sealed.tag, 'base64'));
      return Buffer.concat([d.update(Buffer.from(sealed.data, 'base64')), d.final()]).toString();
    } catch {
      return 'refused';
    }
  })();
  expect(wrongDecrypt).toBe('refused');
});

it('hands a secret only to a paired device token over the local socket', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-handoff-'));
  const path = join(dir, 'handoff.sock');
  const token = 'paired-' + randomBytes(8).toString('hex');
  const server = await startSecretHandoffServer({
    path,
    isPaired: (t) => t === token,
    lookup: (id) => (id === 'login-1' ? 'pw-value' : undefined),
  });
  try {
    const none = await ask(path, { id: 'login-1', token: 'stranger' });
    expect(none.secret).toBeUndefined();
    expect(none.error).toMatch(/not paired/i);
    const ok = await ask(path, { id: 'login-1', token });
    expect(ok.error).toBeUndefined();
    expect(ok.secret).toBeDefined();
    expect(JSON.stringify(ok)).not.toContain('pw-value');
    const missing = await ask(path, { id: 'nope', token });
    expect(missing.error).toMatch(/not found/i);
  } finally {
    await server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
