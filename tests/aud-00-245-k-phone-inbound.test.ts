import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';
import { attachPhoneLink } from '../server/phone-link-wiring';

// Spec file 00 row 664 (AUD-00-245), slice K: inbound phone messages go through the policy. Each message is recorded with its
// decision (relay, read-only or refuse). A message id seen before is ignored (loop guard). Invalid input is dropped. The default
// policy allows no contact, so nothing is relayed until an allowlist is set.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
let core: Core, dir: string, http: Server, base: string, close: () => Promise<void>;
let allowed: Record<string, { readOnly: boolean }> = {};
beforeEach(async () => {
  allowed = {};
  dir = mkdtempSync(join(tmpdir(), 'ad-phone-in-'));
  core = new Core(new Store(dir));
  http = createServer();
  const wiring = attachPhoneLink(http, core, new Secrets(core.store), { policy: () => ({ contacts: allowed, groups: {} }) });
  close = wiring.close;
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', () => resolve()));
  base = `ws://127.0.0.1:${(http.address() as AddressInfo).port}/phone-link`;
});
afterEach(async () => {
  await close();
  await new Promise<void>((resolve) => http.close(() => resolve()));
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const linkedSocket = async () => {
  const started = await actors.run(owner, () => core.execute('phone.pair.start', {}));
  await actors.run(owner, () => core.execute('phone.pair.confirm', { code: started.code, linkKey: 'phone-key-inbound-1234' }));
  const ws = new WebSocket(base, { headers: { 'x-phone-link-key': 'phone-key-inbound-1234' } });
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });
  return ws;
};
const settle = () => new Promise((r) => setTimeout(r, 150));
const history = () => core.store.all<any>('phoneHistory');

it('a message from a contact not on the allowlist is recorded as refused', async () => {
  const ws = await linkedSocket();
  ws.send(JSON.stringify({ messageId: 'm-1', sender: '+15550001', text: 'hello' }));
  await settle();
  expect(history()).toHaveLength(1);
  expect(history()[0]).toMatchObject({ id: 'm-1', action: 'refuse', reason: 'contact not allowed' });
  expect(JSON.stringify(history())).not.toMatch(/hello/);
  ws.close();
});

it('a message from an allowed contact is relayed; a read-only contact is recorded as read-only', async () => {
  allowed = { '+15550002': { readOnly: false }, '+15550003': { readOnly: true } };
  const ws = await linkedSocket();
  ws.send(JSON.stringify({ messageId: 'm-2', sender: '+15550002', text: 'hi' }));
  ws.send(JSON.stringify({ messageId: 'm-3', sender: '+15550003', text: 'hi' }));
  await settle();
  const byId = Object.fromEntries(history().map((r) => [r.id, r.action]));
  expect(byId).toEqual({ 'm-2': 'relay', 'm-3': 'read-only' });
  ws.close();
});

it('a repeated message id is ignored, and invalid input is dropped without closing the socket', async () => {
  allowed = { '+15550002': { readOnly: false } };
  const ws = await linkedSocket();
  ws.send(JSON.stringify({ messageId: 'm-dup', sender: '+15550002', text: 'a' }));
  ws.send(JSON.stringify({ messageId: 'm-dup', sender: '+15550002', text: 'a' }));
  ws.send('not json at all');
  ws.send(JSON.stringify({ sender: '+15550002' }));
  await settle();
  expect(history().filter((r) => r.id === 'm-dup')).toHaveLength(1);
  expect(history()).toHaveLength(1);
  expect(ws.readyState).toBe(WebSocket.OPEN);
  ws.close();
});
