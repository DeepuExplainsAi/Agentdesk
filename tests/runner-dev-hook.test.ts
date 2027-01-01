import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { registerRunner } from '../server/runner';
import { actors } from '../server/request-context';
import type { Identity } from '../server/auth';

// Dev-only test hook: forces the same held-lease state the runner sets on an unproven stop, so the
// on-screen check can run in a real build. It must not exist in a production run or without the flag.
const owner: Identity = {
  id: 'user-owner',
  email: 'owner@example.test',
  role: 'owner',
  agentIds: [],
} as Identity;

let core: Core, runtime: Runtime, dir: string;
const argv = [...process.argv];

function boot() {
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  registerProviders(core, new Secrets(core.store), runtime, {});
  registerRunner(core, new Secrets(core.store), runtime);
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'runner-dev-hook-'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  process.argv = [...argv];
  runtime.close();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('is refused without the dev flag', async () => {
  vi.stubEnv('AGENTDESK_DEV_TEST_HOOKS', '');
  boot();
  expect(core.handlers.has('dev.forceLeaseHold')).toBe(false);
  await expect(core.execute('dev.forceLeaseHold', { id: 'x' })).rejects.toThrow(
    /not available in this runtime/,
  );
});

it('is refused in a production run, even with the flag set', async () => {
  vi.stubEnv('AGENTDESK_DEV_TEST_HOOKS', '1');
  process.argv = [...argv, '--production'];
  boot();
  expect(core.handlers.has('dev.forceLeaseHold')).toBe(false);
  await expect(core.execute('dev.forceLeaseHold', { id: 'x' })).rejects.toThrow(
    /not available in this runtime/,
  );
});

it('forces a held lease that the real release command clears and records with the actor', async () => {
  vi.stubEnv('AGENTDESK_DEV_TEST_HOOKS', '1');
  boot();
  expect(core.handlers.has('dev.forceLeaseHold')).toBe(true);
  await actors.run(owner, () => core.execute('dev.forceLeaseHold', { id: 'fake-runner' }));
  const held = core.store.get<any>('runnerStatus', 'fake-runner');
  expect(held.leaseHeld).toBe(true);
  const released = await actors.run(owner, () =>
    core.execute('runner.releaseLease', { id: 'fake-runner' }),
  );
  expect(released.released).toBe(true);
  expect(core.store.get<any>('runnerStatus', 'fake-runner').leaseHeld).toBe(false);
  const rows = core.store.db
    .prepare("SELECT actor FROM audit_log WHERE action='runner.lease.released'")
    .all();
  expect(rows).toEqual([{ actor: 'user-owner' }]);
});
