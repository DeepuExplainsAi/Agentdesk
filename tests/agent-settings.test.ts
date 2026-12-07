import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Core } from '../server/core';
import { Auth } from '../server/auth';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { registerKnowledge } from '../server/knowledge';
import { registerLocalCatalog } from '../server/local-catalog';
import { workspaceBackup, restoreWorkspace } from '../server/backup';

it('persists validated per-agent appearance and effective voice preferences through restart and backup', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-agent-settings-'));
  let core = new Core(new Store(dir));
  const target = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-agent-settings-restore-'))));
  try {
    const agent = await core.execute('agent.create', { name: 'Preferences' });
    expect(agent).toMatchObject({ chatColor: 'inherit', voiceEnabled: true, spokenReplies: false });
    const peer = await core.execute('agent.create', { name: 'Independent' });
    await core.execute('agent.update', {
      id: agent.id,
      chatColor: 'violet',
      voiceEnabled: false,
      spokenReplies: true,
    });
    core.store.close();
    core = new Core(new Store(dir));
    expect(core.require('agents', agent.id)).toMatchObject({
      chatColor: 'violet',
      voiceEnabled: false,
      spokenReplies: true,
    });
    expect(core.require('agents', peer.id)).toMatchObject({
      chatColor: 'inherit',
      voiceEnabled: true,
      spokenReplies: false,
    });
    await expect(
      core.execute('agent.update', { id: agent.id, chatColor: 'unsafe-css' }),
    ).rejects.toThrow();
    restoreWorkspace(target, workspaceBackup(core));
    expect(target.require('agents', agent.id)).toMatchObject({
      chatColor: 'violet',
      voiceEnabled: false,
      spokenReplies: true,
    });
  } finally {
    core.store.close();
    target.store.close();
  }
});

it('keeps ordered backup models scoped and durable and rejects duplicate or incompatible entries', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-agent-backups-'));
  let core = new Core(new Store(dir));
  let runtime = new Runtime(core);
  const setup = () => registerProviders(core, new Secrets(core.store), runtime, {});
  setup();
  try {
    const agent = await core.execute('agent.create', { name: 'Fallback owner' });
    const peer = await core.execute('agent.create', { name: 'Fallback peer' });
    const auth = new Auth(core, 'local-fixture');
    for (const role of ['admin', 'member', 'read-only'] as const) {
      const actor = { id: role, email: role + '@example.test', role, agentIds: [agent.id] };
      expect(() => auth.authorize(actor, 'provider.agentBackups', { agentId: agent.id })).toThrow();
      expect(() =>
        auth.authorize(actor, 'provider.backups', { agentId: agent.id, models: [] }),
      ).toThrow();
    }
    expect(() =>
      auth.authorize(
        { id: 'owner', email: 'owner@example.test', role: 'owner', agentIds: [] },
        'provider.agentBackups',
        { agentId: agent.id },
      ),
    ).not.toThrow();
    const provider = await core.execute('provider.save', {
      name: 'Configured fixture',
      baseUrl: 'https://fixture.invalid/v1',
      models: ['one', 'two'],
    });
    const models = [
      { provider: provider.id, model: 'two' },
      { provider: provider.id, model: 'one' },
    ];
    await core.execute('provider.backups', { agentId: agent.id, models });
    expect(await core.execute('provider.agentBackups', { agentId: agent.id })).toEqual(models);
    expect(await core.execute('provider.agentBackups', { agentId: peer.id })).toEqual([]);
    await expect(
      core.execute('provider.backups', { agentId: agent.id, models: [models[0], models[0]] }),
    ).rejects.toThrow('distinct');
    await expect(
      core.execute('provider.backups', {
        agentId: agent.id,
        models: [{ provider: 'demo', model: 'demo-v1' }],
      }),
    ).rejects.toThrow('compatible');
    await expect(core.execute('provider.agentBackups', { agentId: 'missing' })).rejects.toThrow();
    runtime.close();
    await runtime.settle();
    core.store.close();
    core = new Core(new Store(dir));
    runtime = new Runtime(core);
    setup();
    expect(await core.execute('provider.agentBackups', { agentId: agent.id })).toEqual(models);
    expect(await core.execute('provider.agentBackups', { agentId: peer.id })).toEqual([]);
  } finally {
    runtime.close();
    await runtime.settle();
    core.store.close();
  }
});

it('derives skill origin from its installation ledger and retains local revisions', async () => {
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-skill-origin-'))));
  registerKnowledge(core, new Secrets(core.store));
  registerLocalCatalog(core);
  try {
    const agent = await core.execute('agent.create', { name: 'Skill owner' });
    const local = await core.execute('skill.save', {
      name: 'authored-skill',
      description: 'Authored locally',
      content: 'Instructions.',
      agentIds: [agent.id],
      enabled: true,
    });
    const entry = (await core.execute('catalog.list')).find(
      (row: { kind: string }) => row.kind === 'skill',
    );
    const installed = await core.execute('catalog.install', { id: entry.id });
    // Persisted content cannot forge catalog provenance in the authorized snapshot.
    core.store.put('skills', { ...local, origin: 'catalog' });
    expect(core.snapshot().skills.find((skill) => skill.id === local.id)).toMatchObject({
      origin: 'local',
      revision: 1,
    });
    expect(core.snapshot().skills.find((skill) => skill.id === installed.recordId)).toMatchObject({
      origin: 'catalog',
    });
    await core.execute('skill.save', { ...local, content: 'Updated instructions.' });
    expect(core.snapshot().skills.find((skill) => skill.id === local.id)).toMatchObject({
      origin: 'local',
      revision: 2,
    });
  } finally {
    core.store.close();
  }
});
