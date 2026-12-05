import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerKnowledge } from '../server/knowledge';
import { registerSettings } from '../server/settings';
import { registerBackup } from '../server/backup';
import { registerSkillBundles, readSkillBundle } from '../server/skill-bundle';
import { registerOrganization } from '../server/organization';
import { zipSync, strToU8 } from 'fflate';
import { Runtime } from '../server/runtime';
let core: Core, dir: string, runtime: Runtime | undefined;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-round5-'));
  core = new Core(new Store(dir));
  registerKnowledge(core, new Secrets(core.store));
  registerSettings(core);
  registerBackup(core);
  registerSkillBundles(core);
  registerOrganization(core);
});
afterEach(async () => {
  runtime?.close();
  runtime = undefined;
  await new Promise((r) => setTimeout(r, 20));
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});
it('roundtrips skill ZIP with content hash and refuses malicious paths, bombs and modified workspace files', async () => {
  const a = await core.execute('agent.create', { name: 'A' });
  const s = await core.execute('skill.save', {
    name: 'safe-skill',
    description: 'Safe',
    content: 'Keep it useful',
    agentIds: [a.id],
  });
  const bundle = await core.execute('skill.export', { id: s.id });
  expect(readSkillBundle(bundle.base64).content).toBe(s.content);
  const imported = await core.execute('skill.import', {
    bundle: bundle.base64,
    id: s.id,
    agentIds: [a.id],
    enabled: true,
  });
  expect(imported.revision).toBe(2);
  writeFileSync(join(dir, 'Agents', a.id, '.agents/skills/safe-skill/SKILL.md'), 'local changes');
  await expect(
    core.execute('skill.import', {
      bundle: bundle.base64,
      id: s.id,
      agentIds: [a.id],
      enabled: true,
    }),
  ).rejects.toThrow('modified');
  for (const files of [
    { '../outside': strToU8('bad') },
    { 'manifest.json': new Uint8Array(200000), 'SKILL.md': strToU8('x') },
  ])
    expect(() => readSkillBundle(Buffer.from(zipSync(files as any)).toString('base64'))).toThrow();
});
it('exports a credential-free workspace and restores validated data into an empty database, refusing partial/overwriting imports', async () => {
  const a = await core.execute('agent.create', { name: 'Saved' });
  await core.execute('memory.save', { agentId: a.id, text: 'Remember', always: false });
  await core.execute('skill.save', {
    name: 'backup-skill',
    description: 'Backup',
    content: 'Skill content',
    agentIds: [a.id],
  });
  core.message({
    id: 'saved-message',
    agentId: a.id,
    conversationId: a.id,
    createdAt: Date.now(),
    text: 'Hello backup',
    role: 'user',
    status: 'complete',
    pinned: true,
    attachments: [{ name: 'note.txt', size: 2, content: 'data:text/plain;base64,aGk=' }],
  });
  core.store.put('workflows', {
    id: 'backup-workflow',
    name: 'Saved workflow',
    graph: {
      nodes: [
        { id: 'start', kind: 'trigger', name: 'Start', x: 0, y: 0, text: '' },
        { id: 'out', kind: 'output', name: 'Output', x: 1, y: 0, text: '' },
      ],
      edges: [{ id: 'edge', from: 'start', to: 'out', type: 'text' }],
    },
    revision: 1,
    paused: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
  core.store.put('workflowTriggers', {
    id: 'backup-workflow-webhook',
    workflowId: 'backup-workflow',
    kind: 'webhook',
    enabled: true,
    cron: '0 9 * * *',
    timezone: 'UTC',
    secretHash: 'never-in-a-backup-hash',
  });
  core.store.put('folders', { id: 'backup-folder', name: 'Saved folder', order: 0 });
  core.store.put('agents', { ...a, folder: 'backup-folder', order: 3 });
  new Secrets(core.store).set('test-key', 'never-in-a-backup');
  const backup = await core.execute('workspace.backup');
  expect(JSON.stringify(backup)).not.toContain('never-in-a-backup');
  const otherDir = mkdtempSync(join(tmpdir(), 'ad-restore-'));
  const other = new Core(new Store(otherDir));
  registerBackup(other);
  try {
    await expect(
      other.execute('workspace.restore', { backup: { ...backup, sha256: '0'.repeat(64) } }),
    ).rejects.toThrow('checksum');
    expect(other.snapshot().agents).toEqual([]);
    const put = other.store.put.bind(other.store);
    const fault = vi.spyOn(other.store, 'put').mockImplementation((collection, value) => {
      if (collection === 'skills') throw new Error('fixture database fault');
      return put(collection, value);
    });
    await expect(other.execute('workspace.restore', { backup })).rejects.toThrow(
      'fixture database fault',
    );
    fault.mockRestore();
    expect(other.snapshot().agents).toEqual([]);
    expect(existsSync(join(otherDir, 'Agents', a.id, '.agents/skills/backup-skill/SKILL.md'))).toBe(
      false,
    );
    const result = await other.execute('workspace.restore', { backup });
    expect(result).toMatchObject({ agents: 1, messages: 1 });
    expect(other.snapshot().messages[0].attachments?.[0].name).toBe('note.txt');
    expect(other.snapshot().skills[0].content).toBe('Skill content');
    expect(other.snapshot().agents[0]).toMatchObject({ folder: 'backup-folder', order: 3 });
    expect(other.store.get('workflowTriggers', 'backup-workflow-webhook')).toMatchObject({
      enabled: false,
      kind: 'webhook',
    });
    expect(other.snapshot().workflows[0].paused).toBe(true);
    await expect(other.execute('workspace.restore', { backup })).rejects.toThrow('empty');
  } finally {
    other.store.close();
    rmSync(otherDir, { recursive: true, force: true });
  }
});
it('persists folders, moves and total ordering and refuses invalid reorder sets', async () => {
  const a = await core.execute('agent.create', { name: 'A' }),
    b = await core.execute('agent.create', { name: 'B' });
  const folder = await core.execute('folder.save', { name: 'Work' });
  await core.execute('item.move', { kind: 'agents', id: a.id, folder: folder.id });
  await core.execute('item.reorder', { kind: 'agents', ids: [b.id, a.id] });
  expect(core.require<any>('agents', b.id).order).toBe(0);
  await expect(
    core.execute('item.reorder', { kind: 'agents', ids: [a.id, a.id] }),
  ).rejects.toThrow();
  await core.execute('folder.delete', { id: folder.id });
  expect(core.require<any>('agents', a.id).folder).toBe('');
});
it('fans out @everyone to real mock turns, routes named mentions and requests actual channel summaries', async () => {
  vi.stubEnv('AGENTDESK_DEMO_DELAY_MS', '10');
  const a = await core.execute('agent.create', { name: 'Alpha' }),
    b = await core.execute('agent.create', { name: 'Beta' });
  const channel = await core.execute('channel.save', {
    name: 'room',
    purpose: '',
    agentIds: [a.id, b.id],
    leadId: a.id,
  });
  const fanout = await core.execute('message.send', {
    agentId: a.id,
    conversationId: channel.id,
    text: '@everyone Review',
    clientMessageId: 'fanout',
  });
  expect(fanout.fanout).toHaveLength(2);
  const replay = await core.execute('message.send', {
    agentId: a.id,
    conversationId: channel.id,
    text: '@everyone Review',
    clientMessageId: 'fanout',
  });
  expect(replay.fanout).toEqual(fanout.fanout);
  const mention = await core.execute('message.send', {
    agentId: a.id,
    conversationId: channel.id,
    text: '@Beta Review',
    clientMessageId: 'mention',
  });
  expect(mention.agentId).toBe(b.id);
  const summary = await core.execute('channel.summarize', {
    id: channel.id,
    clientMessageId: 'summary',
  });
  expect(summary.text).toContain('@everyone Review');
  runtime = new Runtime(core);
  for (let i = 0; i < 500; i++) {
    if (core.getDelivery(summary.id).status === 'complete') break;
    await new Promise((r) => setTimeout(r, 20));
  }
  expect(core.getDelivery(summary.id).status).toBe('complete');
  expect(core.snapshot().messages.filter((m) => m.role === 'assistant')).toHaveLength(4);
});
it('measures 200 agents, 50 channels and 20,000 persisted messages with a 1000ms snapshot and 200ms indexed-conversation search budget', async () => {
  core.store.transaction(() => {
    for (let i = 0; i < 200; i++)
      core.store.put('agents', {
        id: 'perf-agent-' + i,
        name: 'Agent ' + i,
        status: 'idle',
        createdAt: i,
      });
    for (let i = 0; i < 50; i++)
      core.store.put('channels', {
        id: 'perf-channel-' + i,
        name: 'Room ' + i,
        agentIds: ['perf-agent-0'],
        leadId: 'perf-agent-0',
        archived: false,
        createdAt: i,
        purpose: '',
      });
    for (let i = 0; i < 20000; i++)
      core.message({
        id: 'perf-message-' + i,
        conversationId: 'perf-agent-' + (i % 200),
        agentId: 'perf-agent-' + (i % 200),
        text: 'Searchable message ' + i,
        role: 'user',
        status: 'complete',
        createdAt: i,
        pinned: false,
      });
  });
  const start = performance.now();
  const snapshot = core.snapshot();
  const elapsed = performance.now() - start;
  expect(snapshot.agents).toHaveLength(200);
  expect(snapshot.channels).toHaveLength(50);
  expect(snapshot.messages).toHaveLength(20000);
  expect(elapsed).toBeLessThan(1000);
  const queryStart = performance.now();
  const rows = await core.execute('message.search', {
    agentId: 'perf-agent-0',
    query: 'Searchable',
  });
  const queryTime = performance.now() - queryStart;
  expect(rows).toHaveLength(100);
  expect(queryTime).toBeLessThan(200);
  console.log(
    JSON.stringify({
      fixture: '200 agents / 50 channels / 20k messages',
      snapshotMs: Math.round(elapsed),
      searchMs: Math.round(queryTime),
      snapshotBudgetMs: 1000,
      searchBudgetMs: 200,
    }),
  );
});
it('persists workspace reactions, reports actual SQLite bytes and applies shared/new-agent preferences without changing explicit choices', async () => {
  await core.execute('settings.update', {
    sharedInstructions: 'Shared fixture context',
    defaultInstructions: 'Default fixture instructions',
    defaultProvider: 'demo',
    defaultModel: 'demo-concise',
    notificationLevel: 'needs-me',
  });
  const a = await core.execute('agent.create', { name: 'Defaulted' });
  expect(a).toMatchObject({ instructions: 'Default fixture instructions', model: 'demo-concise' });
  const b = await core.execute('agent.create', {
    name: 'Explicit',
    instructions: 'Explicit instructions',
    provider: 'demo',
    model: 'demo-v1',
  });
  expect(b).toMatchObject({ instructions: 'Explicit instructions', model: 'demo-v1' });
  core.message({
    id: 'reaction-fixture',
    conversationId: a.id,
    agentId: a.id,
    role: 'user',
    text: 'A real saved message',
    status: 'complete',
    createdAt: Date.now(),
    pinned: false,
  });
  await core.execute('message.react', { id: 'reaction-fixture', reaction: 'like' });
  expect(core.getMessage('reaction-fixture').reaction).toBe('like');
  const changed = vi.fn();
  core.events.on('change', changed);
  expect(await core.execute('message.search', { agentId: a.id, query: 'real saved' })).toHaveLength(
    1,
  );
  expect(changed).not.toHaveBeenCalled();
  core.events.off('change', changed);
  const storage = await core.execute('workspace.storage');
  expect(storage).toMatchObject({ agents: 2, messages: 1 });
  expect(storage.databaseBytes).toBeGreaterThan(0);
  expect((await core.execute('workspace.backup')).data.messages[0].reaction).toBe('like');
  await core.execute('message.react', { id: 'reaction-fixture', reaction: '' });
  expect(core.getMessage('reaction-fixture').reaction).toBe('');
});
