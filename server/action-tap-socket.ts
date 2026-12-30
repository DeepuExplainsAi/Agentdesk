// Spec file 01 row 35 (AUD-01-035): the per-agent action-tap socket. Newline-delimited JSON-RPC in, replies out.
// Each request goes to the injected upstream forwarder. Request bodies past 1 MiB and responses past 32 MiB are refused.
// The socket is 0600 on POSIX. Redaction and audit of tapped requests are not in the spec and are not built here.
import { chmodSync, existsSync, unlinkSync } from 'node:fs';
import { createServer, type Server, type Socket } from 'node:net';
import { checkActionTapBody } from './action-tap';

export type ActionTapOptions = {
  socketPath: string;
  forward: (line: string) => Promise<string>;
};

function errorLine(message: string): string {
  return JSON.stringify({ error: { code: -32600, message } }) + '\n';
}

export function startActionTapSocket(options: ActionTapOptions): Promise<{ close: () => Promise<void> }> {
  if (existsSync(options.socketPath)) unlinkSync(options.socketPath);
  const server: Server = createServer((socket: Socket) => serve(socket, options.forward));
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.socketPath, () => {
      if (process.platform !== 'win32') chmodSync(options.socketPath, 0o600);
      resolve({
        close: () =>
          new Promise<void>((done) => {
            server.close(() => {
              if (existsSync(options.socketPath)) unlinkSync(options.socketPath);
              done();
            });
          }),
      });
    });
  });
}

function serve(socket: Socket, forward: (line: string) => Promise<string>) {
  let pending = '';
  let queue = Promise.resolve();
  socket.on('data', (chunk: Buffer) => {
    pending += chunk.toString('utf8');
    let at: number;
    while ((at = pending.indexOf('\n')) !== -1) {
      const line = pending.slice(0, at);
      pending = pending.slice(at + 1);
      queue = queue.then(() => handle(socket, line, forward));
    }
    if (!checkActionTapBody('request', Buffer.byteLength(pending, 'utf8')).ok) {
      socket.write(errorLine('Request exceeds 1 MiB'));
      socket.destroy();
    }
  });
  socket.on('error', () => undefined);
}

async function handle(socket: Socket, line: string, forward: (line: string) => Promise<string>) {
  if (socket.destroyed) return;
  if (!checkActionTapBody('request', Buffer.byteLength(line, 'utf8')).ok) {
    socket.write(errorLine('Request exceeds 1 MiB'));
    return;
  }
  let reply: string;
  try {
    reply = await forward(line);
  } catch {
    socket.write(errorLine('Upstream failed'));
    return;
  }
  if (!checkActionTapBody('response', Buffer.byteLength(reply, 'utf8')).ok) {
    socket.write(errorLine('Response exceeds 32 MiB'));
    return;
  }
  socket.write(reply + '\n');
}
