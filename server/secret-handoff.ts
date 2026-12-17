import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:net';
import { unlinkSync, existsSync } from 'node:fs';

// Spec file 00, row 239: a local socket hands encrypted secrets to a paired device. The key is derived from
// the device token, which only the paired device holds, so the wire carries ciphertext only.

export type SealedSecret = { iv: string; tag: string; data: string };

export function encryptHandoff(secret: string, deviceToken: string): SealedSecret {
  const key = createHash('sha256').update('agentdesk-handoff:' + deviceToken).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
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
