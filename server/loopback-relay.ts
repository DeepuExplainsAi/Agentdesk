// Spec file 01 row 73 (AUD-01-073), SOCKS5 relay slice B: loopback HTTP CONNECT listener that tunnels through an
// upstream SOCKS5 proxy. Caps: 256 simultaneous connections, 64 KiB header read, 30-second header deadline.
// Open in this slice: plain HTTP request forwarding (non-CONNECT requests get 501) and the proxy credential challenge.
import { createServer, connect, type Server, type Socket } from 'node:net';
import { socks5Handshake, type Socks5Auth } from './socks5-handshake';
import { relayFailureStatus } from './relay-failure-status';

export const RELAY_LIMITS = { maxConnections: 256, maxHeaderBytes: 65536, headerDeadlineMs: 30000 } as const;

export type RelayOptions = {
  upstream: { host: string; port: number; auth?: Socks5Auth };
  maxConnections?: number;
  headerDeadlineMs?: number;
};

export type LoopbackRelay = { port: number; close: () => Promise<void> };

function respond(sock: Socket, status: string) {
  sock.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

export function startLoopbackRelay(options: RelayOptions): Promise<LoopbackRelay> {
  const maxConnections = options.maxConnections ?? RELAY_LIMITS.maxConnections;
  const headerDeadlineMs = options.headerDeadlineMs ?? RELAY_LIMITS.headerDeadlineMs;
  const open = new Set<Socket>();
  // Every accepted socket, including refused ones, so close() can end them all.
  const everySocket = new Set<Socket>();

  const handle = (client: Socket) => {
    everySocket.add(client);
    client.on('close', () => everySocket.delete(client));
    if (open.size >= maxConnections) {
      respond(client, '503 Service Unavailable');
      return;
    }
    open.add(client);
    client.on('close', () => open.delete(client));
    client.on('error', () => client.destroy());
    let buffer = Buffer.alloc(0);
    let headerDone = false;
    const deadline = setTimeout(() => client.destroy(), headerDeadlineMs);
    deadline.unref?.();

    const onHeader = (chunk: Buffer) => {
      if (headerDone) return;
      buffer = Buffer.concat([buffer, chunk]);
      if (buffer.length > RELAY_LIMITS.maxHeaderBytes && buffer.indexOf('\r\n\r\n') < 0) {
        headerDone = true;
        clearTimeout(deadline);
        respond(client, '431 Request Header Fields Too Large');
        return;
      }
      const end = buffer.indexOf('\r\n\r\n');
      if (end < 0) return;
      headerDone = true;
      clearTimeout(deadline);
      client.off('data', onHeader);
      const requestLine = buffer.subarray(0, buffer.indexOf('\r\n')).toString('latin1');
      const leftover = buffer.subarray(end + 4);
      const match = /^CONNECT ([^\s:]+):(\d{1,5}) HTTP\/1\.[01]$/.exec(requestLine);
      if (!match) {
        respond(client, '501 Not Implemented');
        return;
      }
      void tunnel(client, match[1], Number(match[2]), leftover);
    };
    client.on('data', onHeader);
  };

  const tunnel = async (client: Socket, host: string, port: number, leftover: Buffer) => {
    const upstream = connect(options.upstream.port, options.upstream.host);
    upstream.on('error', () => client.destroy());
    try {
      await new Promise<void>((resolve, reject) => {
        upstream.once('connect', resolve);
        upstream.once('error', reject);
      });
      await socks5Handshake(upstream, { host, port }, { auth: options.upstream.auth });
    } catch (e) {
      upstream.destroy();
      // AUD-04-066-A: a refused proxy login answers 407; any other upstream failure answers 502.
      const loginRefused = (e as { reason?: string }).reason === 'login-refused';
      respond(client, relayFailureStatus(loginRefused ? 'login-refused' : 'unreachable'));
      return;
    }
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    if (leftover.length) upstream.write(leftover);
    client.pipe(upstream);
    upstream.pipe(client);
    client.on('close', () => upstream.destroy());
    upstream.on('close', () => client.destroy());
  };

  return new Promise((resolve, reject) => {
    const server: Server = createServer(handle);
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as { port: number }).port;
      resolve({
        port,
        close: () =>
          new Promise<void>((done) => {
            for (const s of everySocket) s.destroy();
            server.close(() => done());
          }),
      });
    });
  });
}

// AUD-01-029-B: hop-by-hop headers are not forwarded (RFC 7230 section 6.1) and neither is any header the Connection
// header names.
const HOP_BY_HOP = [
  'connection',
  'keep-alive',
  'proxy-connection',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
];

export function stripHopByHopHeaders(headers: Record<string, string>): Record<string, string> {
  const named = Object.entries(headers)
    .filter(([k]) => k.toLowerCase() === 'connection')
    .flatMap(([, v]) => v.split(',').map((t) => t.trim().toLowerCase()))
    .filter((t) => t.length > 0);
  const drop = new Set([...HOP_BY_HOP, ...named]);
  return Object.fromEntries(Object.entries(headers).filter(([k]) => !drop.has(k.toLowerCase())));
}

export const FAILED_DOMAIN_LIMIT = 64;

// Failed target domains for error diagnostics. Re-adding a domain makes it the newest; the oldest is forgotten.
export class FailedDomainMemory {
  private domains: string[] = [];

  add(domain: string): void {
    this.domains = this.domains.filter((d) => d !== domain);
    this.domains.push(domain);
    if (this.domains.length > FAILED_DOMAIN_LIMIT) this.domains.splice(0, this.domains.length - FAILED_DOMAIN_LIMIT);
  }

  has(domain: string): boolean {
    return this.domains.includes(domain);
  }

  list(): string[] {
    return [...this.domains];
  }
}
