import { it, expect } from 'vitest';
import { createServer, connect, type Socket } from 'node:net';
import { startLoopbackRelay, RELAY_LIMITS } from '../server/loopback-relay';

// Spec file 01 row 73 (AUD-01-073), SOCKS5 relay slice B: a loopback HTTP CONNECT listener that tunnels through an
// upstream SOCKS5 proxy. Caps: 256 connections, 64 KiB header read, 30 s header deadline.
function echoSocks() {
  return new Promise<{ port: number; close: () => void }>((resolve) => {
    const server = createServer((sock) => {
      let step = 0;
      sock.on('data', (chunk) => {
        if (step === 0) {
          step = 1;
          sock.write(Buffer.from([5, 0]));
        } else if (step === 1) {
          step = 2;
          sock.write(Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0]));
        } else {
          sock.write(chunk); // echo once the tunnel is open
        }
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ port: (server.address() as { port: number }).port, close: () => server.close() }));
  });
}

function readUntil(sock: Socket, marker: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let acc = '';
    const onData = (d: Buffer) => {
      acc += d.toString('utf8');
      if (acc.includes(marker)) {
        sock.off('data', onData);
        resolve(acc);
      }
    };
    sock.on('data', onData);
    sock.once('close', () => reject(new Error('closed before ' + marker)));
  });
}

it('the documented caps are 256 connections, 64 KiB headers and a 30 s header deadline', () => {
  expect(RELAY_LIMITS).toEqual({ maxConnections: 256, maxHeaderBytes: 65536, headerDeadlineMs: 30000 });
});

it('a CONNECT request is tunnelled through the upstream SOCKS5 proxy and bytes flow both ways', async () => {
  const upstream = await echoSocks();
  const relay = await startLoopbackRelay({ upstream: { host: '127.0.0.1', port: upstream.port } });
  const sock = connect(relay.port, '127.0.0.1');
  try {
    await new Promise((r) => sock.once('connect', r));
    sock.write('CONNECT example.test:443 HTTP/1.1\r\nHost: example.test:443\r\n\r\n');
    expect(await readUntil(sock, '\r\n\r\n')).toContain('200');
    sock.write('ping');
    expect(await readUntil(sock, 'ping')).toContain('ping');
  } finally {
    sock.destroy();
    await relay.close();
    upstream.close();
  }
});

it('a header larger than 64 KiB is refused with 431', async () => {
  const relay = await startLoopbackRelay({ upstream: { host: '127.0.0.1', port: 1 } });
  const sock = connect(relay.port, '127.0.0.1');
  try {
    await new Promise((r) => sock.once('connect', r));
    sock.write('GET / HTTP/1.1\r\nX: ' + 'a'.repeat(RELAY_LIMITS.maxHeaderBytes + 10));
    expect(await readUntil(sock, '431')).toContain('431');
  } finally {
    sock.destroy();
    await relay.close();
  }
});

it('connections beyond the limit are refused with 503', async () => {
  const relay = await startLoopbackRelay({ upstream: { host: '127.0.0.1', port: 1 }, maxConnections: 1 });
  const first = connect(relay.port, '127.0.0.1');
  const second = connect(relay.port, '127.0.0.1');
  try {
    const bothUp = Promise.all([
      new Promise((r) => first.once('connect', r)),
      new Promise((r) => second.once('connect', r)),
    ]);
    await bothUp;
    first.write('GET / HTTP/1.1\r\n');
    second.write('GET / HTTP/1.1\r\n\r\n');
    expect(await readUntil(second, '503')).toContain('503');
  } finally {
    first.destroy();
    second.destroy();
    await relay.close();
  }
});
