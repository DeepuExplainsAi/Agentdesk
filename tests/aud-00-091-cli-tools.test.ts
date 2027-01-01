import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, chmodSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { registerAdapters } from '../server/adapters';
import { adapters } from '../shared/adapters';

// Spec file 00 row 91 (AUD-00-091): the auto-detected setup dialog reviews locally discovered model servers OR CLI tools.
// provider.discover also lists installed CLI tools (found on PATH) that are not registered as providers yet.
let dir: string, binDir: string, core: Core;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-cli-tools-'));
  binDir = join(dir, 'bin');
  mkdirSync(binDir);
  core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  const secrets = new Secrets(core.store);
  registerProviders(core, secrets, runtime, { openRouterKey: undefined });
  registerAdapters(core, secrets);
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  vi.stubEnv('AGENTDESK_ADAPTERS_DISABLE_DETECTION', '');
  vi.stubEnv('PATH', binDir);
  vi.stubGlobal('fetch', async () => {
    throw new Error('no local model server in this test');
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

function fakeBinary(name: string) {
  const p = join(binDir, name);
  writeFileSync(p, '#!/bin/sh\necho 1\n');
  chmodSync(p, 0o755);
}

it('discovery lists an installed CLI tool by id and name', async () => {
  const first = adapters[0];
  fakeBinary(first.binary);
  const r = await core.execute('provider.discover');
  expect(r.tools).toEqual([{ id: first.id, name: first.name }]);
});

it('a CLI tool that is already registered as a provider is not offered again', async () => {
  const first = adapters[0];
  fakeBinary(first.binary);
  core.store.put('providers', {
    id: 'adapter-' + first.id,
    name: first.name,
    kind: 'cli',
    baseUrl: '',
    models: ['default'],
    enabled: true,
  });
  const r = await core.execute('provider.discover');
  expect(r.tools).toEqual([]);
});

it('a CLI tool whose binary is missing is not offered', async () => {
  const r = await core.execute('provider.discover');
  expect(r.tools).toEqual([]);
});
