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
import { loadPhonePolicy, savePhonePolicy } from '../server/phone-allowlist';

// Spec file 00 row 664 (AUD-00-245), slice L: the contact and group allowlists are set by an administrator and stored. The bridge
// reads them for every inbound message, so an allowed contact is relayed and an unlisted one is refused.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
const member = { id: 'user-member', role: 'member', agentIds: [] } as unknown as Identity;
let core: Core, dir: string, http: Server, base: string, close: () => Promise<void>;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-phone-allow-'));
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

const allowlist = {
  contacts: [{ id: '+15550002', readOnly: false }],
  groups: [{ id: 'team-room', everyMessage: false, readOnly: true }],
};

it('no allowlist is stored until set; the stored policy round-trips', () => {
  expect(loadPhonePolicy(core.store)).toEqual({ contacts: {}, groups: {} });
  savePhonePolicy(core.store, { contacts: { '+15550002': { readOnly: false } }, groups: {} });
  expect(loadPhonePolicy(core.store).contacts).toEqual({ '+15550002': { readOnly: false } });
});

it('an administrator sets the allowlist through the command, and a member is refused', async () => {
  await actors.run(owner, () => core.execute('phone.allowlist.set', allowlist));
  const got = await actors.run(owner, () => core.execute('phone.allowlist.get', {}));
  expect(got.contacts).toEqual({ '+15550002': { readOnly: false } });
  expect(got.groups).toEqual({ 'team-room': { everyMessage: false, readOnly: true } });
  await expect(actors.run(member, () => core.execute('phone.allowlist.set', allowlist))).rejects.toThrow(/administrator/i);
});

it('the bridge reads the stored allowlist: an allowed contact is relayed and an unlisted one is refused', async () => {
  await actors.run(owner, () => core.execute('phone.allowlist.set', allowlist));
  const started = await actors.run(owner, () => core.execute('phone.pair.start', {}));
  await actors.run(owner, () => core.execute('phone.pair.confirm', { code: started.code, linkKey: 'phone-key-allow-5678' }));
  const ws = new WebSocket(base, { headers: { 'x-phone-link-key': 'phone-key-allow-5678' } });
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });
  ws.send(JSON.stringify({ messageId: 'a-1', sender: '+15550002', text: 'x' }));
  ws.send(JSON.stringify({ messageId: 'a-2', sender: '+15559999', text: 'x' }));
  await new Promise((r) => setTimeout(r, 150));
  const byId = Object.fromEntries(core.store.all<any>('phoneHistory').map((r) => [r.id, r.action]));
  expect(byId).toEqual({ 'a-1': 'relay', 'a-2': 'refuse' });
  ws.close();
});
