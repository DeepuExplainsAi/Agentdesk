import { it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server } from 'node:http';
import { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { attachPhoneLinkSocket, PHONE_KEEPALIVE_MS, PHONE_SILENCE_MS } from '../server/phone-link-socket';

// Spec file 00 row 245 (AUD-00-245): the phone-linked WebSocket session. Upgrades are accepted only when the link is
// linked and the presented key matches (constant time). Keep-alive pings every 25,000 ms; a socket silent for
// 90,000 ms is terminated (file 04 "Watchdogs and Stall Detection").
let http: Server;
let base = '';
let linked = true;
const KEY = 'k'.repeat(40);

beforeAll(async () => {
  http = createServer((_req, res) => res.end());
  attachPhoneLinkSocket(http, {
    isLinked: () => linked,
    expectedKey: () => KEY,
    keepAliveMs: 40,
    silenceMs: 150,
  });
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
  base = `ws://127.0.0.1:${(http.address() as AddressInfo).port}/phone-link`;
});
afterAll(() => new Promise<void>((resolve) => http.close(() => resolve())));

const open = (headers: Record<string, string>, autoPong = true) =>
  new Promise<WebSocket>((resolve, reject) => {
    const ws = new WebSocket(base, { headers, autoPong });
    ws.once('open', () => resolve(ws));
    ws.once('unexpected-response', (_req, res) => {
      reject(new Error(`refused ${res.statusCode}`));
    });
    ws.once('error', reject);
  });

it('sets the spec values: keep-alive 25,000 ms and silence limit 90,000 ms', () => {
  expect(PHONE_KEEPALIVE_MS).toBe(25000);
  expect(PHONE_SILENCE_MS).toBe(90000);
});

it('accepts a linked phone that presents the right key', async () => {
  linked = true;
  const ws = await open({ 'x-phone-link-key': KEY });
  expect(ws.readyState).toBe(WebSocket.OPEN);
  ws.close();
});

it('refuses a wrong key and a link that is not linked, with 401', async () => {
  linked = true;
  await expect(open({ 'x-phone-link-key': 'x'.repeat(40) })).rejects.toThrow('refused 401');
  await expect(open({})).rejects.toThrow('refused 401');
  linked = false;
  await expect(open({ 'x-phone-link-key': KEY })).rejects.toThrow('refused 401');
  linked = true;
});

it('pings the phone on the keep-alive interval', async () => {
  const ws = await open({ 'x-phone-link-key': KEY });
  let pings = 0;
  ws.on('ping', () => (pings += 1));
  await new Promise((r) => setTimeout(r, 200));
  expect(pings).toBeGreaterThanOrEqual(3);
  ws.close();
});

it('terminates a socket that stays silent past the silence limit', async () => {
  const ws = await open({ 'x-phone-link-key': KEY }, false);
  const closed = new Promise<number>((resolve) => ws.once('close', (code) => resolve(code)));
  const started = Date.now();
  await closed;
  expect(Date.now() - started).toBeLessThan(1000);
});
