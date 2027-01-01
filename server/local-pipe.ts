// Spec file 01 row 14 and section 6 (AUD-01-073-C): owner-only local socket server for named-pipe style IPC.
// Random hex ids, a path length cap, one live owner per path, a stale path reclaimed, mode 0600. Unix domain sockets
// are used here; Windows named pipes need a Windows host and are a live part.
import { createServer, connect, type Server, type Socket } from 'node:net';
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

/** Path length cap: 104 characters on macOS, 108 on Linux. The stricter cap applies. */
export const PIPE_PATH_MAX = 104;

export type LocalPipe = { path: string; close: () => Promise<void> };

export function pipeId(): string {
  return randomBytes(16).toString('hex');
}

export function pipePath(dir: string, id: string): string {
  const path = join(dir, `${id}.sock`);
  if (path.length > PIPE_PATH_MAX) throw new Error('Pipe path is too long for the OS socket limit');
  return path;
}

function isLive(path: string): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = connect(path);
    probe.once('connect', () => {
      probe.destroy();
      resolve(true);
    });
    probe.once('error', () => resolve(false));
  });
}

export async function startLocalPipe(options: {
  path: string;
  handle: (request: any) => unknown | Promise<unknown>;
}): Promise<LocalPipe> {
  const { path, handle } = options;
  if (existsSync(path)) {
    if (await isLive(path)) throw new Error('Pipe path is already owned by a live process');
    unlinkSync(path);
  }
  const sockets = new Set<Socket>();
  const server: Server = createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    let buffer = '';
    socket.setEncoding('utf8');
    socket.on('data', async (chunk: string) => {
      buffer += chunk;
      let nl = buffer.indexOf('\n');
      while (nl >= 0) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        nl = buffer.indexOf('\n');
        let reply: unknown;
        try {
          reply = await handle(JSON.parse(line));
        } catch {
          reply = { ok: false, error: 'Invalid request' };
        }
        socket.write(JSON.stringify(reply) + '\n');
      }
    });
    socket.on('error', () => socket.destroy());
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(path, () => resolve());
  });
  chmodSync(path, 0o600);
  return {
    path,
    close: () =>
      new Promise<void>((resolve) => {
        for (const s of sockets) s.destroy();
        server.close(() => {
          if (existsSync(path)) unlinkSync(path);
          resolve();
        });
      }),
  };
}
