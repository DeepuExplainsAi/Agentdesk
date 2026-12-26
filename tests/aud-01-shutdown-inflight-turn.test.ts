import { it, expect, vi, afterEach, beforeEach } from 'vitest';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { registerRunner } from '../server/runner';

// Spec file 01 section 8.9: when shutdown closes the runtime and then the database, a turn still in flight must not
// reach the closed database. Its completion must not raise an unhandled rejection.
let core: Core, runtime: Runtime, dir: string;
const unhandled: unknown[] = [];
const onUnhandled = (reason: unknown) => void unhandled.push(reason);

beforeEach(() => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  unhandled.length = 0;
  process.on('unhandledRejection', onUnhandled);
  dir = mkdtempSync(join(tmpdir(), 'shutdown-inflight-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  registerProviders(core, new Secrets(core.store), runtime, {});
  registerRunner(core, new Secrets(core.store), runtime);
});

afterEach(() => {
  process.off('unhandledRejection', onUnhandled);
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

it('closing the runtime and then the database while a turn runs raises no unhandled rejection', async () => {
  const launchLog = join(dir, 'launches.log');
  const runner = await core.execute('runner.save', {
    name: 'Hang probe',
    command: process.execPath,
    args: [resolve('tests/fixtures/runner-hang-probe.mjs'), launchLog],
    models: ['fixture'],
    enabled: true,
  });
  const agent = await core.execute('agent.create', { name: 'Hang', provider: runner.id, model: 'fixture' });
  await core.execute('message.send', { agentId: agent.id, clientMessageId: 'inflight-1', text: 'Work' });
  const end = Date.now() + 10000;
  while (!(existsSync(launchLog) && readFileSync(launchLog, 'utf8').trim()) && Date.now() < end) {
    await new Promise((r) => setTimeout(r, 100));
  }
  expect(existsSync(launchLog)).toBe(true);

  runtime.close();
  core.store.close();
  await new Promise((r) => setTimeout(r, 1500));
  expect(unhandled.map(String)).toEqual([]);
});
