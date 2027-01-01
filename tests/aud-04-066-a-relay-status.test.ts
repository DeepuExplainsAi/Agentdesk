import { it, expect } from 'vitest';
import { createServer, connect, type Socket } from 'node:net';
import { startLoopbackRelay } from '../server/loopback-relay';
import { relayFailureStatus } from '../server/relay-failure-status';

// AUD-04-066-A: relay failure statuses. A refused proxy login answers 407 (Proxy Authentication Required). A blocked or
// unreachable upstream answers 502 Bad Gateway. Neither tears down the relay.
it('maps a refused login to 407 and other upstream failures to 502', () => {
  expect(relayFailureStatus('login-refused')).toBe('407 Proxy Authentication Required');
  expect(relayFailureStatus('blocked')).toBe('502 Bad Gateway');
  expect(relayFailureStatus('unreachable')).toBe('502 Bad Gateway');
});

// Fake SOCKS5 upstream. mode 'login' asks for a login and refuses it; mode 'refuse' accepts no login and refuses the
// connection with reply 4 (host unreachable).
function fakeSocks(mode: 'login' | 'refuse') {
  return new Promise<{ port: number; close: () => void }>((resolve) => {
    const server = createServer((sock) => {
      let step = 0;
      sock.on('data', () => {
        if (step === 0) {
          step = 1;
          sock.write(mode === 'login' ? Buffer.from([5, 2]) : Buffer.from([5, 0]));
        } else if (step === 1 && mode === 'login') {
          step = 2;
          sock.write(Buffer.from([1, 1])); // login status 1: refused
        } else {
          sock.write(Buffer.from([5, 4, 0, 1, 0, 0, 0, 0, 0, 0])); // reply 4: host unreachable
        }
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ port: (server.address() as { port: number }).port, close: () => server.close() }));
  });
}

function statusLineFor(port: number) {
  return new Promise<string>((resolve, reject) => {
    const sock: Socket = connect(port, '127.0.0.1');
    let acc = '';
    sock.on('data', (d) => {
      acc += d.toString('utf8');
      if (acc.includes('\r\n')) {
        sock.destroy();
        resolve(acc.split('\r\n')[0]);
      }
    });
    sock.on('error', reject);
    sock.on('connect', () => sock.write('CONNECT example.test:443 HTTP/1.1\r\nHost: example.test:443\r\n\r\n'));
  });
}

it('answers 407 when the upstream refuses the proxy login', async () => {
  const upstream = await fakeSocks('login');
  const relay = await startLoopbackRelay({
    upstream: { host: '127.0.0.1', port: upstream.port, auth: { username: 'u', password: 'wrong' } },
  });
  try {
    expect(await statusLineFor(relay.port)).toBe('HTTP/1.1 407 Proxy Authentication Required');
  } finally {
    await relay.close();
    upstream.close();
  }
});

it('answers 502 when the upstream refuses the connection', async () => {
  const upstream = await fakeSocks('refuse');
  const relay = await startLoopbackRelay({ upstream: { host: '127.0.0.1', port: upstream.port } });
  try {
    expect(await statusLineFor(relay.port)).toBe('HTTP/1.1 502 Bad Gateway');
  } finally {
    await relay.close();
    upstream.close();
  }
});
