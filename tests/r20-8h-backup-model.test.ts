import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { workspaceBackup, restoreWorkspace } from '../server/backup';

it('a backup restored after its model is delisted keeps the unchanged agent model', async () => {
  const source = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-r20-8h-src-'))));
  const target = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-r20-8h-dst-'))));
  try {
    const agent = await source.execute('agent.create', { name: 'Model keeper' });
    source.store.put('agents', { ...agent, provider: 'demo', model: 'demo-v1' });
    const backup = workspaceBackup(source);
    // The model is delisted after the backup was taken.
    const demo = source.require<any>('providers', 'demo');
    source.store.put('providers', { ...demo, models: ['demo-concise'], disabledModels: ['demo-v1'] });
    expect(() => restoreWorkspace(target, backup)).not.toThrow();
    expect(target.require<any>('agents', agent.id)).toMatchObject({
      provider: 'demo',
      model: 'demo-v1',
    });
  } finally {
    source.store.close();
    target.store.close();
  }
});
