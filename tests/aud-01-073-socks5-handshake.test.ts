import { it, expect } from 'vitest';
import { createServer, connect, type Socket } from 'node:net';
import { socks5Handshake, SOCKS5_HANDSHAKE_MS } from '../server/socks5-handshake';

// Spec file 01 row 73 (AUD-01-073), SOCKS5 relay slice A: the upstream handshake (RFC 1928 and RFC 1929).
// Spec: a 20-second SOCKS5 upstream handshake deadline.
function fakeSocks(script: (sock: Socket, received: Buffer[]) => void) {
  return new Promise<{ port: number; close: () => void; received: Buffer[] }>((resolve) => {
    const received: Buffer[] = [];
    const server = createServer((sock) => script(sock, received));
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({ port: addr.port, close: () => server.close(), received });
    });
  });
}
const client = (port: number) => connect(port, '127.0.0.1');

it('the no-auth handshake sends a CONNECT for the domain and resolves on success', async () => {
  const srv = await fakeSocks((sock, received) => {
    sock.on('data', (chunk) => {
      received.push(chunk);
      if (received.length === 1) sock.write(Buffer.from([5, 0]));
      if (received.length === 2) sock.write(Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0]));
    });
  });
  const sock = client(srv.port);
  try {
    await socks5Handshake(sock, { host: 'example.test', port: 443 });
    expect(srv.received[0]).toEqual(Buffer.from([5, 1, 0]));
    const req = srv.received[1];
    expect(req.subarray(0, 4)).toEqual(Buffer.from([5, 1, 0, 3]));
    expect(req[4]).toBe('example.test'.length);
    expect(req.subarray(5, 5 + 'example.test'.length).toString()).toBe('example.test');
    expect(req.readUInt16BE(req.length - 2)).toBe(443);
  } finally {
    sock.destroy();
    srv.close();
  }
});

it('a server that asks for a username and password gets them in RFC 1929 form', async () => {
  const srv = await fakeSocks((sock, received) => {
    sock.on('data', (chunk) => {
      received.push(chunk);
      if (received.length === 1) sock.write(Buffer.from([5, 2]));
      if (received.length === 2) sock.write(Buffer.from([1, 0]));
      if (received.length === 3) sock.write(Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0]));
    });
  });
  const sock = client(srv.port);
  try {
    await socks5Handshake(sock, { host: 'h.test', port: 80 }, { auth: { username: 'u1', password: 'p2' } });
    expect(srv.received[0]).toEqual(Buffer.from([5, 2, 0, 2]));
    expect(srv.received[1]).toEqual(Buffer.from([1, 2, 0x75, 0x31, 2, 0x70, 0x32]));
  } finally {
    sock.destroy();
    srv.close();
  }
});

it('a refused method, a failed login and a refused connect each reject', async () => {
  const refuseMethod = await fakeSocks((sock) => sock.write(Buffer.from([5, 0xff])));
  const s1 = client(refuseMethod.port);
  await expect(socks5Handshake(s1, { host: 'a.test', port: 1 })).rejects.toThrow(/method/i);
  s1.destroy();
  refuseMethod.close();

  const badLogin = await fakeSocks((sock, received) => {
    sock.on('data', () => {
      if (received.push(Buffer.alloc(0)) === 1) sock.write(Buffer.from([5, 2]));
      else sock.write(Buffer.from([1, 1]));
    });
  });
  const s2 = client(badLogin.port);
  await expect(
    socks5Handshake(s2, { host: 'a.test', port: 1 }, { auth: { username: 'x', password: 'y' } }),
  ).rejects.toThrow(/login/i);
  s2.destroy();
  badLogin.close();

  const refusedConnect = await fakeSocks((sock, received) => {
    sock.on('data', () => {
      if (received.push(Buffer.alloc(0)) === 1) sock.write(Buffer.from([5, 0]));
      else sock.write(Buffer.from([5, 5, 0, 1, 0, 0, 0, 0, 0, 0]));
    });
  });
  const s3 = client(refusedConnect.port);
  await expect(socks5Handshake(s3, { host: 'a.test', port: 1 })).rejects.toThrow(/refused/i);
  s3.destroy();
  refusedConnect.close();
});

it('a silent upstream is cut off at the 20-second handshake deadline', async () => {
  expect(SOCKS5_HANDSHAKE_MS).toBe(20000);
  const silent = await fakeSocks(() => {});
  const sock = client(silent.port);
  try {
    await expect(socks5Handshake(sock, { host: 'a.test', port: 1 }, { deadlineMs: 100 })).rejects.toThrow(/timed out/i);
  } finally {
    sock.destroy();
    silent.close();
  }
});
