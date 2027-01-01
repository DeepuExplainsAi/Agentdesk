// Spec file 01 row 73 (AUD-01-073), SOCKS5 relay slice A: the upstream SOCKS5 handshake (RFC 1928 and RFC 1929).
// The relay gives up on an upstream that does not finish the handshake within SOCKS5_HANDSHAKE_MS.
import type { Socket } from 'node:net';
import { PublicError } from './public-error';

export const SOCKS5_HANDSHAKE_MS = 20000;

export type Socks5Target = { host: string; port: number };
export type Socks5Auth = { username: string; password: string };

/** Reads exactly n bytes from the socket, buffering whatever else arrives. Rejects when the socket closes first. */
function reader(socket: Socket) {
  let pending = Buffer.alloc(0);
  let waiting: { n: number; resolve: (b: Buffer) => void; reject: (e: Error) => void } | undefined;
  const pump = () => {
    if (waiting && pending.length >= waiting.n) {
      const out = pending.subarray(0, waiting.n);
      pending = pending.subarray(waiting.n);
      const w = waiting;
      waiting = undefined;
      w.resolve(Buffer.from(out));
    }
  };
  socket.on('data', (chunk: Buffer) => {
    pending = Buffer.concat([pending, chunk]);
    pump();
  });
  socket.on('close', () => {
    if (waiting) {
      const w = waiting;
      waiting = undefined;
      w.reject(new PublicError('SOCKS5 connection closed during the handshake'));
    }
  });
  return (n: number) =>
    new Promise<Buffer>((resolve, reject) => {
      waiting = { n, resolve, reject };
      pump();
    });
}

export function buildGreeting(auth?: Socks5Auth): Buffer {
  return auth ? Buffer.from([5, 2, 0, 2]) : Buffer.from([5, 1, 0]);
}

export function buildUserPass(auth: Socks5Auth): Buffer {
  const user = Buffer.from(auth.username, 'utf8');
  const pass = Buffer.from(auth.password, 'utf8');
  if (user.length > 255 || pass.length > 255) throw new PublicError('SOCKS5 credentials are too long');
  return Buffer.concat([Buffer.from([1, user.length]), user, Buffer.from([pass.length]), pass]);
}

export function buildConnect(target: Socks5Target): Buffer {
  const host = Buffer.from(target.host, 'utf8');
  if (host.length === 0 || host.length > 255) throw new PublicError('SOCKS5 target host is invalid');
  const port = Buffer.alloc(2);
  port.writeUInt16BE(target.port);
  return Buffer.concat([Buffer.from([5, 1, 0, 3, host.length]), host, port]);
}

/** Runs the handshake on a connected socket. Resolves when the upstream accepts the CONNECT. */
export async function socks5Handshake(
  socket: Socket,
  target: Socks5Target,
  options: { auth?: Socks5Auth; deadlineMs?: number } = {},
): Promise<void> {
  const read = reader(socket);
  const run = async () => {
    socket.write(buildGreeting(options.auth));
    const [ver, method] = await read(2);
    if (ver !== 5) throw new PublicError('SOCKS5 upstream sent a bad version');
    if (method === 2) {
      if (!options.auth) throw new PublicError('SOCKS5 upstream asked for a login the client does not have');
      socket.write(buildUserPass(options.auth));
      const [, status] = await read(2);
      if (status !== 0) throw Object.assign(new PublicError('SOCKS5 upstream refused the login'), { reason: 'login-refused' });
    } else if (method !== 0) {
      throw new PublicError('SOCKS5 upstream refused every offered method');
    }
    socket.write(buildConnect(target));
    const [rver, rep] = await read(2);
    if (rver !== 5) throw new PublicError('SOCKS5 upstream sent a bad reply');
    if (rep !== 0) throw new PublicError('SOCKS5 upstream refused the connection');
    // Drain the bound address: its length depends on the address type.
    const [, atyp] = await read(2);
    if (atyp !== 1 && atyp !== 3 && atyp !== 4) throw new PublicError('SOCKS5 upstream sent a bad address type');
    const addrLen = atyp === 1 ? 4 : atyp === 4 ? 16 : (await read(1))[0];
    await read(addrLen + 2);
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new PublicError('SOCKS5 handshake timed out'));
      socket.destroy();
    }, options.deadlineMs ?? SOCKS5_HANDSHAKE_MS);
  });
  try {
    await Promise.race([run(), deadline]);
  } catch (error) {
    socket.destroy();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
