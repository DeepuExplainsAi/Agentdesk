import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerWebFeatures } from '../server/web-features';

it('does not report disabled custom connections as connected after an earlier successful invocation', async () => {
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-marketplace-state-'))));
  registerWebFeatures(core, new Secrets(core.store));
  try {
    const agent = await core.execute('agent.create', { name: 'Connection state fixture' });
    const connection = await core.execute('connection.save', {
      name: 'Version only',
      kind: 'command',
      command: process.execPath,
      args: ['--version'],
      agentIds: [agent.id],
    });
    await core.execute('connection.invoke', { id: connection.id, agentId: agent.id, input: '' });
    const state = async () =>
      (await core.execute('connection.list')).catalog.find(
        (entry: { id: string }) => entry.id === 'custom-command',
      ).state;
    expect(await state()).toBe('connected');
    const tested = core.store.get<{ id: string }>('connections', connection.id)!;
    await core.execute('connection.save', { ...tested, enabled: false });
    expect(await state()).toBe('needs credentials');
    await core.execute('connection.save', { ...tested, enabled: true });
    // Validated save drops old success metadata; enabling alone is not a successful test.
    expect(await state()).toBe('needs credentials');
    await core.execute('connection.invoke', { id: connection.id, agentId: agent.id, input: '' });
    expect(await state()).toBe('connected');
  } finally {
    core.store.close();
  }
});
