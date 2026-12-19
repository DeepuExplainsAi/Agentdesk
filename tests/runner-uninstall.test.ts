import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerRunner, runJsonLines, stopPersistentProviders } from '../server/runner';

let core: Core, runtime: Runtime, secrets: Secrets, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-uninstall-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  secrets = new Secrets(core.store);
  registerRunner(core, secrets, runtime);
});
afterEach(async () => {
  stopPersistentProviders();
  runtime.close();
  await runtime.settle();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});
const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

it('remove stops the provider process group and deletes only the installed runtime; accounts and the provider stay', async () => {
  const provider = await core.execute('runner.save', {
    name: 'Installed fixture',
    command: process.execPath,
    args: [join(process.cwd(), 'tests/fixtures/persistent-provider.mjs')],
    models: ['test-model'],
    env: {},
    versionArgs: ['-e', '0'],
    modelsArgs: ['-e', '0'],
    persistent: true,
  });
  const def = core.store.get<any>('runners', provider.id);
  const pids: string[] = [];
  await runJsonLines(def, { prompt: 'warm' }, (e) => e.type === 'delta' && pids.push(e.text), new AbortController().signal, {}, 10000);
  const pid = Number(pids[0]);
  expect(alive(pid)).toBe(true);

  const root = join(dir, 'runtimes', provider.id, '1.0.0-abc');
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'fixture-bin'), 'binary');
  core.store.put('managedRuntimes', {
    id: provider.id,
    root,
    executable: join(root, 'fixture-bin'),
    pin: { version: '1.0.0', executable: 'fixture-bin', files: {} },
  });
  core.store.put('providerAccounts', { id: 'acct-1', providerId: provider.id, label: 'Work' });
  secrets.set('account-acct-1', 'account-secret-value');

  await core.execute('runner.uninstall', { id: provider.id });

  expect(alive(pid)).toBe(false);
  expect(existsSync(root)).toBe(false);
  expect(core.store.get('managedRuntimes', provider.id)).toBeUndefined();
  expect(core.store.get('runners', provider.id)).toBeDefined();
  expect(core.store.get('providers', provider.id)).toBeDefined();
  expect(core.store.get('providerAccounts', 'acct-1')).toBeDefined();
  expect(secrets.get('account-acct-1')).toBe('account-secret-value');
});
