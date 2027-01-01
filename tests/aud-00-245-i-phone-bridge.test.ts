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

// Spec file 00 row 245 (AUD-00-245), slice I: the phone link bridge end to end over a real HTTP server. The socket opens only
// for a linked phone that presents the stored link key; a revoked or unpaired link is refused.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
let core: Core, dir: string, http: Server, base: string, close: () => Promise<void>;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-phone-bridge-'));
  core = new Core(new Store(dir));
  http = createServer();
  const wiring = attachPhoneLink(http, core, new Secrets(core.store));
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

// Resolves 'open' when the upgrade succeeds, or the HTTP status when it is refused.
const connect = (key?: string) =>
  new Promise<'open' | number>((resolve) => {
    const ws = new WebSocket(base, key === undefined ? {} : { headers: { 'x-phone-link-key': key } });
    ws.on('open', () => {
      resolve('open');
      ws.close();
    });
    ws.on('unexpected-response', (_req, res) => resolve(res.statusCode ?? 0));
    ws.on('error', () => resolve(-1));
  });

const pair = async (key: string) => {
  const started = await actors.run(owner, () => core.execute('phone.pair.start', {}));
  await actors.run(owner, () => core.execute('phone.pair.confirm', { code: started.code, linkKey: key }));
};

it('refuses the socket while no phone is linked', async () => {
  expect(await connect('phone-key-abcdef-1234')).toBe(401);
});

it('opens the socket for the linked phone with its key, and refuses a wrong key', async () => {
  await pair('phone-key-abcdef-1234');
  expect(await connect('phone-key-abcdef-1234')).toBe('open');
  expect(await connect('phone-key-abcdef-0000')).toBe(401);
  expect(await connect()).toBe(401);
});

it('refuses the socket again after the phone is revoked', async () => {
  await pair('phone-key-abcdef-1234');
  await actors.run(owner, () => core.execute('phone.revoke', {}));
  expect(await connect('phone-key-abcdef-1234')).toBe(401);
});
