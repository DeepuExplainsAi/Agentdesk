import { it, expect, afterEach } from 'vitest';
import { createServer, type Server } from 'node:http';
import { WebSocket } from 'ws';
import { attachLiveViewGateway } from '../server/live-view-gateway';

// Spec file 01 row 32 (AUD-01-032): the live-view WebSocket server enforces the bearer subprotocol (401 otherwise)
// and the 4-session capacity, on a real socket.
let http: Server | undefined;
let gateway: { close: () => Promise<void> } | undefined;
afterEach(async () => {
  await gateway?.close();
  await new Promise<void>((done) => (http ? http.close(() => done()) : done()));
  http = undefined;
  gateway = undefined;
});

async function start(token: string) {
  http = createServer();
  gateway = attachLiveViewGateway(http, { token, path: '/live-view' });
  await new Promise<void>((done) => http!.listen(0, '127.0.0.1', () => done()));
  const port = (http!.address() as { port: number }).port;
  return (session: string) => `ws://127.0.0.1:${port}/live-view?session=${session}`;
}

function open(url: string, protocols?: string[]) {
  return new Promise<{ ok: true; socket: WebSocket } | { ok: false; status: number }>((resolve) => {
    const socket = new WebSocket(url, protocols);
    socket.once('open', () => resolve({ ok: true, socket }));
    socket.once('unexpected-response', (_req, res) => resolve({ ok: false, status: res.statusCode ?? 0 }));
    socket.once('error', () => undefined);
  });
}

it('refuses a wrong or missing bearer token with 401', async () => {
  const url = await start('s3cret');
  const bad = await open(url('a'), ['bearer.nope']);
  expect(bad).toEqual({ ok: false, status: 401 });
  const none = await open(url('a'));
  expect(none).toEqual({ ok: false, status: 401 });
});

it('accepts the matching token and refuses a fifth concurrent session', async () => {
  const url = await start('s3cret');
  const sockets: WebSocket[] = [];
  for (const id of ['s1', 's2', 's3', 's4']) {
    const r = await open(url(id), ['bearer.s3cret']);
    expect(r.ok).toBe(true);
    if (r.ok) sockets.push(r.socket);
  }
  const fifth = await open(url('s5'), ['bearer.s3cret']);
  expect(fifth).toEqual({ ok: false, status: 503 });
  // A closed session frees its slot, so a fifth session can then connect.
  sockets[0].close();
  await new Promise((done) => setTimeout(done, 100));
  const after = await open(url('s5'), ['bearer.s3cret']);
  expect(after.ok).toBe(true);
  if (after.ok) after.socket.close();
  for (const s of sockets.slice(1)) s.close();
});
