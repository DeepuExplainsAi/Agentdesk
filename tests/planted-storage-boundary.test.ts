import { it, expect } from 'vitest';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerProviders } from '../server/providers';
import { registerKnowledge } from '../server/knowledge';
import { registerSettings } from '../server/settings';
import { registerBackup } from '../server/backup';
import { logRecord } from '../server/structured-log';

it('keeps planted values out of a disposable data directory, portable exports and structured request record', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-planted-boundary-'));
  const store = new Store(dir),
    core = new Core(store),
    secrets = new Secrets(store),
    runtime = new Runtime(core);
  const plantedKey = 'fixture-provider-secret-7eabc02dd981';
  const plantedVault = 'fixture-vault-secret-3cf90ae571d6';
  try {
    registerProviders(core, secrets, runtime, {});
    registerKnowledge(core, secrets);
    registerSettings(core);
    registerBackup(core);
    await core.execute('provider.save', {
      name: 'Fixture',
      baseUrl: 'https://fixture.example/v1',
      models: ['fixture'],
      apiKey: plantedKey,
    });
    await core.execute('vault.save', {
      name: 'Fixture vault',
      kind: 'login',
      secret: plantedVault,
    });
    expect(
      secrets.get('provider-' + core.snapshot().providers.find((p) => p.name === 'Fixture')!.id),
    ).toBe(plantedKey);
    const exports = JSON.stringify([
      await core.execute('workspace.export'),
      await core.execute('workspace.backup'),
    ]);
    const log = logRecord('request', {
      method: 'POST',
      status: 200,
      durationMs: 1,
      extra: plantedKey,
    } as any);
    for (const value of [plantedKey, plantedVault]) {
      expect(exports).not.toContain(value);
      expect(log).not.toContain(value);
    }
    runtime.close();
    await runtime.settle();
    store.close();
    const files = (path: string): string[] =>
      readdirSync(path, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
          ? files(join(path, entry.name))
          : entry.isFile()
            ? [join(path, entry.name)]
            : [],
      );
    for (const file of files(dir))
      for (const value of [plantedKey, plantedVault])
        expect(readFileSync(file).includes(Buffer.from(value)), file).toBe(false);
  } finally {
    runtime.close();
    try {
      store.close();
    } catch {
      /* Already closed for the on-disk scan. */
    }
    rmSync(dir, { recursive: true, force: true });
  }
});
