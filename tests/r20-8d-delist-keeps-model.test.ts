import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerProviderPreferences } from '../server/provider-preferences';

it('delisting a model an agent uses is refused and the agent keeps its saved model', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-delist-'));
  let core: Core | undefined;
  try {
    core = new Core(new Store(dir));
    registerProviderPreferences(core, new Secrets(core.store));
    core.store.put('providers', {
      id: 'p1',
      name: 'P1',
      enabled: true,
      models: ['m1', 'm2'],
      kind: 'api',
    } as any);
    core.store.put('agents', {
      id: 'a1',
      name: 'Agent',
      provider: 'p1',
      model: 'm1',
      effort: 'medium',
      updatedAt: 1,
    } as any);
    const modelUse = core.handlers.get('provider.modelUse') as (input: any) => unknown;
    let message = '';
    try {
      modelUse({ id: 'p1', model: 'm1', enabled: false });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/Move current, pending, default and backup assignments/);
    expect((core.store.get('agents', 'a1') as any).model).toBe('m1');
    expect((core.store.get('providers', 'p1') as any).disabledModels ?? []).not.toContain('m1');
  } finally {
    // The store holds the database open; close it before the directory is removed (Windows locks open files).
    core?.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
