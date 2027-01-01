import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';
import { joinedSessionBearer } from '../server/joined-servers';
import { registerJoinedServerCommands } from '../server/joined-server-commands';
import { readFileSync } from 'node:fs';

// Spec file 03 row 083 (AUD-03-083), slice B: an administrator joins a remote server with a pinned fingerprint; the session
// bearer is sealed. Listing shows the server without its bearer. Removing a server is a soft delete.
const owner = { id: 'user-owner', role: 'owner', agentIds: [] } as unknown as Identity;
const member = { id: 'user-member', role: 'member', agentIds: [] } as unknown as Identity;
let core: Core, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-joined-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerJoinedServerCommands(core, secrets);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const join_ = (over: Record<string, unknown> = {}) => ({
  serverId: 'srv-1',
  displayName: 'Lab server',
  pinnedFingerprint: 'sha256:0123456789abcdef',
  transportKind: 'direct',
  apiAddress: 'https://lab.example.test/api',
  sessionBearer: 'session-BEARER-VALUE-0007',
  ...over,
});

it('an administrator joins a server; the list shows it without the bearer; the bearer is sealed', async () => {
  await actors.run(owner, () => core.execute('joinedServer.join', join_()));
  const list = await actors.run(owner, () => core.execute('joinedServer.list', {}));
  expect(list.map((s: any) => s.serverId)).toEqual(['srv-1']);
  expect(JSON.stringify(list)).not.toMatch(/session-BEARER-VALUE/);
  expect(joinedSessionBearer(secrets, 'srv-1')).toBe('session-BEARER-VALUE-0007');
});

it('removing a server hides it from the list; it stays visible when removed servers are requested', async () => {
  await actors.run(owner, () => core.execute('joinedServer.join', join_()));
  await actors.run(owner, () => core.execute('joinedServer.remove', { serverId: 'srv-1' }));
  expect(await actors.run(owner, () => core.execute('joinedServer.list', {}))).toEqual([]);
  const all = await actors.run(owner, () => core.execute('joinedServer.list', { includeRemoved: true }));
  expect(all[0]).toMatchObject({ serverId: 'srv-1', removed: true });
});

it('refuses a member, an unsupported transport, and a non-web address', async () => {
  await expect(actors.run(member, () => core.execute('joinedServer.join', join_()))).rejects.toThrow(/administrator/i);
  await expect(
    actors.run(owner, () => core.execute('joinedServer.join', join_({ transportKind: 'carrier-pigeon' }))),
  ).rejects.toThrow();
  await expect(
    actors.run(owner, () => core.execute('joinedServer.join', join_({ apiAddress: 'ftp://lab.example.test' }))),
  ).rejects.toThrow(/http/i);
});

it('the app entry registers the joined server commands', () => {
  const entry = readFileSync(new URL('../server/index.ts', import.meta.url), 'utf8');
  expect(entry).toContain('registerJoinedServerCommands(core, secrets);');
});
