// Spec file 01 row 32 (AUD-01-032): attaches the live-view WebSocket server to an HTTP server.
// Upgrades are refused with 401 unless the bearer subprotocol matches; a fifth concurrent session is refused with 503.
// A closed session releases its slot; an unconnected slot is swept after 60 s (LiveViewSlots).
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { LiveViewSlots, upgradeStatus } from './live-view-slots';

export function attachLiveViewGateway(
  http: Server,
  options: { token: string; path: string },
): { close: () => Promise<void> } {
  const slots = new LiveViewSlots();
  const wss = new WebSocketServer({
    noServer: true,
    handleProtocols: (protocols: Set<string>) => [...protocols].find((p) => p.startsWith('bearer.')) ?? false,
  });
  const sweep = setInterval(() => slots.sweep(Date.now()), 10_000);
  sweep.unref();
  const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(req.url ?? '/', 'http://gateway.invalid');
    if (url.pathname !== options.path) return;
    const auth = upgradeStatus(req.headers['sec-websocket-protocol'], options.token);
    if (auth.status !== 101) return refuse(socket, 401, 'Unauthorized');
    const session = url.searchParams.get('session') ?? '';
    if (!session || slots.acquire(session, Date.now()) === 'full') return refuse(socket, 503, 'Service Unavailable');
    wss.handleUpgrade(req, socket, head, (ws: WebSocket) => {
      slots.markConnected(session);
      ws.on('close', () => slots.release(session));
    });
  };
  http.on('upgrade', onUpgrade);
  return {
    close: () =>
      new Promise<void>((done) => {
        clearInterval(sweep);
        http.off('upgrade', onUpgrade);
        wss.close(() => done());
      }),
  };
}

function refuse(socket: Duplex, status: number, text: string) {
  socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  socket.destroy();
}
