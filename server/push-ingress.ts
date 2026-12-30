// Spec file 00 row 240 (AUD-00-240): local push-signalling ingress. A persistent local socket (0600 on POSIX)
// receives newline-delimited wake and webhook pings. A heartbeat line goes to every connected client on a timer
// (HEARTBEAT.pingEveryMs by default). Other kinds and malformed lines are ignored.
import { chmodSync, existsSync, unlinkSync } from 'node:fs';
import { createServer, type Server, type Socket } from 'node:net';
import { HEARTBEAT } from './heartbeat';

export type PushPingKind = 'wake' | 'webhook';

export async function startPushIngress(options: {
  socketPath: string;
  heartbeatMs?: number;
  onPing: (kind: PushPingKind) => void;
}): Promise<{ close: () => Promise<void> }> {
  if (existsSync(options.socketPath)) unlinkSync(options.socketPath);
  const clients = new Set<Socket>();
  const server: Server = createServer((socket) => {
    clients.add(socket);
    socket.on('close', () => clients.delete(socket));
    socket.on('error', () => undefined);
    let pending = '';
    socket.on('data', (chunk: Buffer) => {
      pending += chunk.toString('utf8');
      let at: number;
      while ((at = pending.indexOf('\n')) !== -1) {
        const line = pending.slice(0, at);
        pending = pending.slice(at + 1);
        let kind: unknown;
        try {
          kind = (JSON.parse(line) as { kind?: unknown }).kind;
        } catch {
          continue;
        }
        if (kind === 'wake' || kind === 'webhook') options.onPing(kind);
      }
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.socketPath, () => resolve());
  });
  if (process.platform !== 'win32') chmodSync(options.socketPath, 0o600);
  const timer = setInterval(() => {
    for (const client of clients) client.write('{"type":"heartbeat"}\n');
  }, options.heartbeatMs ?? HEARTBEAT.pingEveryMs);
  timer.unref();
  return {
    close: () =>
      new Promise<void>((done) => {
        clearInterval(timer);
        for (const client of clients) client.destroy();
        server.close(() => {
          if (existsSync(options.socketPath)) unlinkSync(options.socketPath);
          done();
        });
      }),
  };
}
