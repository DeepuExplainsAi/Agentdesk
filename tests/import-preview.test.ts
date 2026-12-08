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
    const backup = await source.execute('workspace.backup');
    const before = JSON.stringify(destination.snapshot());
    const preview = await destination.execute('workspace.preview', { backup });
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
