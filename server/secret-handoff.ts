import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { connect, createServer, type Server } from 'node:net';
import { unlinkSync, existsSync } from 'node:fs';

// Spec file 00, row 239: a local socket hands encrypted secrets to a paired device. The key is derived from
// the device token, which only the paired device holds, so the wire carries ciphertext only.

export type SealedSecret = { iv: string; tag: string; data: string };

export function encryptHandoff(secret: string, deviceToken: string): SealedSecret {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', handoffKey(deviceToken), iv);
  const data = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
}

function handoffKey(deviceToken: string): Buffer {
  return createHash('sha256').update('agentdesk-handoff:' + deviceToken).digest();
}

/** The paired extension's side: decrypts a sealed secret with the key derived from its device token. Throws on a wrong token or a changed ciphertext. */
export function decryptHandoff(sealed: SealedSecret, deviceToken: string): string {
  const decipher = createDecipheriv('aes-256-gcm', handoffKey(deviceToken), Buffer.from(sealed.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(sealed.tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(sealed.data, 'base64')), decipher.final()]).toString('utf8');
}

/** Connects to the local socket, asks for one item with the device token, and decrypts the reply. */
export function requestHandoffSecret(options: { path: string; id: string; token: string }): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(options.path);
    let reply = '';
    socket.on('connect', () => socket.end(JSON.stringify({ id: options.id, token: options.token }) + '\n'));
    socket.on('data', (chunk) => {
      reply += chunk.toString('utf8');
      if (reply.length > 1_000_000) socket.destroy();
    });
    socket.on('error', reject);
    socket.on('end', () => {
      let body: { error?: string; secret?: SealedSecret };
      try {
        body = JSON.parse(reply.trim());
      } catch {
        return reject(new Error('Bad reply'));
      }
      if (body.error) return reject(new Error(body.error));
      try {
        resolve(decryptHandoff(body.secret as SealedSecret, options.token));
      } catch {
        reject(new Error('Secret could not be decrypted'));
      }
    });
  });
}

export async function startSecretHandoffServer(options: {
  path: string;
  isPaired: (token: string) => boolean;
  lookup: (id: string) => string | undefined;
}) {
  if (existsSync(options.path)) unlinkSync(options.path);
  const server: Server = createServer((socket) => {
    let buf = '';
    let answered = false;
    socket.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      if (answered || buf.length > 4096 || !buf.includes('\n')) return;
      answered = true;
      let reply: object;
      try {
        const request = JSON.parse(buf.split('\n')[0]);
        const token = String(request.token ?? '');
        if (!token || !options.isPaired(token)) {
          reply = { error: 'Device not paired' };
        } else {
          const secret = options.lookup(String(request.id ?? ''));
          reply = secret === undefined ? { error: 'Item not found' } : { secret: encryptHandoff(secret, token) };
        }
      } catch {
        reply = { error: 'Bad request' };
      }
      socket.end(JSON.stringify(reply) + '\n');
    });
    socket.on('error', () => socket.destroy());
  });
  await new Promise<void>((resolve) => server.listen(options.path, resolve));
  return {
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
