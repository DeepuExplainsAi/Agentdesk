import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerBackup } from '../server/backup';
import { registerKnowledge } from '../server/knowledge';

it('preflights every import record without writing and revalidates apply after the preview', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agentdesk-preview-'));
  const source = new Core(new Store(join(root, 'source'))),
    destination = new Core(new Store(join(root, 'destination')));
  for (const core of [source, destination]) {
    registerBackup(core);
    registerKnowledge(core, new Secrets(core.store));
  }
  try {
    const agent = await source.execute('agent.create', { name: 'Imported teammate' });
    await source.execute('skill.save', {
      name: 'preview-skill',
      description: 'Local skill',
      content: 'Review before applying',
      agentIds: [agent.id],
      enabled: true,
    });
    source.store.put('settings', {
      id: 'preferences',
      responseStyle: 'final',
      sharedInstructions: 'Review import preferences',
    });
    const backup = await source.execute('workspace.backup');
    const before = JSON.stringify(destination.snapshot());
    const preview = await destination.execute('workspace.preview', { backup });
    expect(preview.settings).toMatchObject({
      responseStyle: 'final',
      sharedInstructions: 'Review import preferences',
    });
    expect(preview.counts.agents).toBe(1);
    expect(preview.items).toContainEqual({
      collection: 'agents',
      id: agent.id,
      name: 'Imported teammate',
    });
    expect(JSON.stringify(destination.snapshot())).toBe(before);
    expect(existsSync(join(root, 'destination', 'Agents', agent.id))).toBe(false);
    await expect(
      destination.execute('workspace.preview', { backup: { ...backup, sha256: '0'.repeat(64) } }),
    ).rejects.toThrow('checksum');
    await destination.execute('agent.create', { name: 'Work added after preview' });
    await expect(destination.execute('workspace.restore', { backup })).rejects.toThrow('empty');
    expect(destination.snapshot().agents.map((a) => a.name)).toEqual(['Work added after preview']);
  } finally {
    source.store.close();
    destination.store.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it('previews and restores skills with duplicate agent assignments exactly once', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agentdesk-preview-duplicates-'));
  const source = new Core(new Store(join(root, 'source')));
  const destination = new Core(new Store(join(root, 'destination')));
  for (const core of [source, destination]) {
    registerBackup(core);
    registerKnowledge(core, new Secrets(core.store));
  }
  try {
    const agent = await source.execute('agent.create', { name: 'Imported teammate' });
    const skill = await source.execute('skill.save', {
      name: 'duplicate-assignment',
      description: 'One managed destination per agent',
      content: 'Review local work',
      agentIds: [agent.id, agent.id],
      enabled: true,
    });
    const backup = await source.execute('workspace.backup');
    expect((await destination.execute('workspace.preview', { backup })).counts.skills).toBe(1);
    await destination.execute('workspace.restore', { backup });
    expect(
      destination.store.get<import('../shared/types').Skill>('skills', skill.id)?.agentIds,
    ).toEqual([agent.id]);
    expect(
      existsSync(
        join(root, 'destination', 'Agents', agent.id, '.agents/skills', skill.name, 'SKILL.md'),
      ),
    ).toBe(true);
  } finally {
    source.store.close();
    destination.store.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it('refuses cross-record managed skill destination collisions during preview, before any write', async () => {
  const { createHash } = await import('node:crypto');
  const root = mkdtempSync(join(tmpdir(), 'agentdesk-preview-collision-'));
  const source = new Core(new Store(join(root, 'source')));
  const destination = new Core(new Store(join(root, 'destination')));
  for (const core of [source, destination]) {
    registerBackup(core);
    registerKnowledge(core, new Secrets(core.store));
  }
  try {
    const agent = await source.execute('agent.create', { name: 'Skill owner' });
    await source.execute('skill.save', {
      name: 'same-path',
      description: 'Original',
      content: 'Original content',
      agentIds: [agent.id],
      enabled: true,
    });
    const backup = await source.execute('workspace.backup');
    backup.data.skills.push({
      ...backup.data.skills[0],
      id: 'distinct-skill-record',
      content: 'Conflicting content',
    });
    backup.sha256 = createHash('sha256').update(JSON.stringify(backup.data)).digest('hex');
    const before = JSON.stringify(destination.snapshot());
    await expect(destination.execute('workspace.preview', { backup })).rejects.toThrow(
      'destination',
    );
    expect(JSON.stringify(destination.snapshot())).toBe(before);
    expect(existsSync(join(root, 'destination', 'Agents'))).toBe(false);
  } finally {
    source.store.close();
    destination.store.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it('preflights selected dependencies and restores only reviewed selected records', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agentdesk-selection-'));
  const source = new Core(new Store(join(root, 'source'))),
    destination = new Core(new Store(join(root, 'destination')));
  for (const core of [source, destination]) {
    registerBackup(core);
    registerKnowledge(core, new Secrets(core.store));
  }
  try {
    const selected = await source.execute('agent.create', { name: 'Selected' });
    await source.execute('agent.create', { name: 'Not selected' });
    const skill = await source.execute('skill.save', {
      name: 'needs-owner',
      description: 'Requires selected owner',
      content: 'Reviewed',
      agentIds: [selected.id],
      enabled: true,
    });
    const backup = await source.execute('workspace.backup');
    const invalid = [{ collection: 'skills', id: skill.id }];
    await expect(
      destination.execute('workspace.preview', { backup, selection: invalid }),
    ).rejects.toThrow('missing agent');
    expect(destination.snapshot().agents).toHaveLength(0);
    const selection = [{ collection: 'agents', id: selected.id }, ...invalid];
    const preview = await destination.execute('workspace.preview', { backup, selection });
    expect(preview.items.map((i: any) => i.id)).toEqual([selected.id, skill.id]);
    expect(destination.snapshot().agents).toHaveLength(0);
    await destination.execute('workspace.restore', { backup, selection });
    expect(destination.snapshot().agents.map((a) => a.id)).toEqual([selected.id]);
    expect(destination.snapshot().skills.map((s) => s.id)).toEqual([skill.id]);
  } finally {
    source.store.close();
    destination.store.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it('rejects imported defaults with an invalid timezone or an agent limit below the reviewed count', async () => {
  const { createHash } = await import('node:crypto');
  const root = mkdtempSync(join(tmpdir(), 'agentdesk-import-defaults-'));
  const source = new Core(new Store(join(root, 'source')));
  const destination = new Core(new Store(join(root, 'destination')));
  for (const core of [source, destination]) registerBackup(core);
  try {
    await source.execute('agent.create', { name: 'First' });
    await source.execute('agent.create', { name: 'Second' });
    const original = await source.execute('workspace.backup');
    for (const settings of [{ defaultTimezone: 'Not/AZone' }, { agentLimit: 1 }]) {
      const backup = structuredClone(original);
      Object.assign(backup.data.settings, settings);
      backup.sha256 = createHash('sha256').update(JSON.stringify(backup.data)).digest('hex');
      await expect(destination.execute('workspace.preview', { backup })).rejects.toThrow();
      await expect(destination.execute('workspace.restore', { backup })).rejects.toThrow();
      expect(destination.snapshot().agents).toHaveLength(0);
    }
    await destination.execute('workspace.restore', { backup: original });
    expect(destination.snapshot().agents).toHaveLength(2);
  } finally {
    source.store.close();
    destination.store.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it('rejects a selected routine result whose delivery was excluded, before writing', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agentdesk-result-dependency-'));
  const source = new Core(new Store(join(root, 'source')));
  const destination = new Core(new Store(join(root, 'destination')));
  for (const core of [source, destination]) registerBackup(core);
  try {
    const agent = await source.execute('agent.create', { name: 'Routine owner' });
    source.delivery({
      id: 'delivery-one',
      agentId: agent.id,
      conversationId: agent.id,
      clientMessageId: 'client-one',
      text: 'fixture',
      status: 'error',
      queueOrder: 0,
      createdAt: 1,
      lane: 'main',
    });
    source.store.put('routines', {
      id: 'result-one',
      name: 'Live routine',
      agentId: agent.id,
      prompt: 'Check',
      kind: 'daily',
      time: '09:00',
      cron: '0 9 * * 1-5',
      timezone: 'UTC',
      nextRun: Date.now() + 60000,
      enabled: true,
      createdAt: 1,
    });
    source.store.put('routineResults', {
      id: 'result-one',
      deliveryId: 'delivery-one',
      status: 'error',
      notice: 'fixture',
      createdAt: 1,
    });
    const backup = await source.execute('workspace.backup');
    const missingRoutine = [
      { collection: 'agents', id: agent.id },
      { collection: 'routineResults', id: 'result-one' },
      { collection: 'deliveries', id: 'delivery-one' },
    ];
    await expect(
      destination.execute('workspace.preview', { backup, selection: missingRoutine }),
    ).rejects.toThrow('routine referenced');
    const selection = [
      { collection: 'agents', id: agent.id },
      { collection: 'routines', id: 'result-one' },
      { collection: 'routineResults', id: 'result-one' },
    ];
    await expect(destination.execute('workspace.preview', { backup, selection })).rejects.toThrow(
      'routine result delivery',
    );
    expect(destination.snapshot().agents).toHaveLength(0);
    selection.push({ collection: 'deliveries', id: 'delivery-one' });
    await destination.execute('workspace.restore', { backup, selection });
    expect(destination.store.get('routineResults', 'result-one')).toBeTruthy();
  } finally {
    source.store.close();
    destination.store.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it('imports old backups with orphaned routine results after an agent is deleted', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agentdesk-result-orphan-'));
  const source = new Core(new Store(join(root, 'source')));
  const destination = new Core(new Store(join(root, 'destination')));
  for (const core of [source, destination]) registerBackup(core);
  try {
    const agent = await source.execute('agent.create', { name: 'Deleted routine owner' });
    source.store.put('routines', {
      id: 'routine-one',
      name: 'Routine',
      agentId: agent.id,
      prompt: 'Check',
      kind: 'daily',
      time: '09:00',
      cron: '0 9 * * 1-5',
      timezone: 'UTC',
      nextRun: Date.now() + 60000,
      enabled: true,
      createdAt: 1,
    });
    source.delivery({
      id: 'delivery-one',
      agentId: agent.id,
      conversationId: agent.id,
      clientMessageId: 'client-one',
      text: 'fixture',
      status: 'complete',
      queueOrder: 0,
      createdAt: 1,
      lane: 'main',
      routineId: 'routine-one',
    });
    source.store.put('routineResults', {
      id: 'routine-one',
      deliveryId: 'delivery-one',
      status: 'complete',
      notice: 'done',
      createdAt: 1,
    });
    await source.execute('agent.delete', { id: agent.id });
    const backup = await source.execute('workspace.backup');
    // Emulate a checksum-valid older export that retained the now-obsolete result.
    backup.data.routineResults = [
      {
        id: 'routine-one',
        deliveryId: 'delivery-one',
        status: 'complete',
        notice: 'done',
        createdAt: 1,
      },
    ];
    const { createHash } = await import('node:crypto');
    backup.sha256 = createHash('sha256').update(JSON.stringify(backup.data)).digest('hex');
    const preview = await destination.execute('workspace.preview', { backup });
    expect(preview.counts.routineResults).toBe(0);
    await destination.execute('workspace.restore', { backup });
    expect(destination.store.all('routineResults')).toHaveLength(0);
  } finally {
    source.store.close();
    destination.store.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it('restores a surviving reassigned routine result whose old delivery was deleted', async () => {
  const root = mkdtempSync(join(tmpdir(), 'agentdesk-reassigned-result-'));
  const source = new Core(new Store(join(root, 'source')));
  const destination = new Core(new Store(join(root, 'destination')));
  for (const core of [source, destination]) registerBackup(core);
  try {
    const old = await source.execute('agent.create', { name: 'Old owner' });
    const next = await source.execute('agent.create', { name: 'New owner' });
    source.store.put('routines', {
      id: 'routine-one',
      name: 'Routine',
      agentId: next.id,
      prompt: 'Check',
      kind: 'daily',
      time: '09:00',
      cron: '0 9 * * 1-5',
      timezone: 'UTC',
      nextRun: Date.now() + 60000,
      enabled: true,
      createdAt: 1,
    });
    source.delivery({
      id: 'delivery-one',
      agentId: old.id,
      conversationId: old.id,
      clientMessageId: 'client-one',
      text: 'fixture',
      status: 'complete',
      queueOrder: 0,
      createdAt: 1,
      lane: 'main',
      routineId: 'routine-one',
    });
    source.store.put('routineResults', {
      id: 'routine-one',
      deliveryId: 'delivery-one',
      status: 'complete',
      notice: 'done',
      createdAt: 1,
    });
    await source.execute('agent.delete', { id: old.id });
    const backup = await source.execute('workspace.backup');
    const preview = await destination.execute('workspace.preview', { backup });
    expect(preview.counts.routineResults).toBe(1);
    await destination.execute('workspace.restore', { backup });
    expect(destination.store.get<any>('routineResults', 'routine-one')).toMatchObject({
      status: 'complete',
      notice: 'done',
    });
    expect(destination.store.get<any>('routineResults', 'routine-one').deliveryId).toBeUndefined();
  } finally {
    source.store.close();
    destination.store.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it('selectively previews and restores version-2 backups without routine results', async () => {
  const { createHash } = await import('node:crypto');
  const root = mkdtempSync(join(tmpdir(), 'agentdesk-v2-select-'));
  const source = new Core(new Store(join(root, 'source')));
  const destination = new Core(new Store(join(root, 'destination')));
  for (const core of [source, destination]) registerBackup(core);
  try {
    const agent = await source.execute('agent.create', { name: 'Legacy selection' });
    const backup = await source.execute('workspace.backup');
    backup.version = 2;
    delete backup.data.routineResults;
    backup.sha256 = createHash('sha256').update(JSON.stringify(backup.data)).digest('hex');
    const selection = [{ collection: 'agents', id: agent.id }];
    expect(
      (await destination.execute('workspace.preview', { backup, selection })).counts.agents,
    ).toBe(1);
    await destination.execute('workspace.restore', { backup, selection });
    expect(destination.snapshot().agents.map((a) => a.id)).toEqual([agent.id]);
  } finally {
    source.store.close();
    destination.store.close();
    rmSync(root, { recursive: true, force: true });
  }
});
