import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { WorkflowTriggers } from '../server/workflow-triggers';
import { saveAccount } from '../server/account-connectors';
import { RepositoryWatch } from '../server/repository-watch';

// Spec file 00 row 253 (AUD-00-253), slice I: the repository watch runs on a timer whose interval is a required input (the spec
// names none). A failing feed is reported and the timer keeps running; stop cancels it.
let dir: string;
let core: Core;
let secrets: Secrets;
beforeEach(() => {
  vi.useFakeTimers();
  dir = mkdtempSync(join(tmpdir(), 'ad-repo-timer-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  saveAccount(core.store, secrets, 'source-hosting', 'octo', { accessToken: 't' }, { watchRepositories: ['owner/app'] });
});
afterEach(() => {
  vi.useRealTimers();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('the interval must be a positive whole number of milliseconds', () => {
  const triggers = new WorkflowTriggers(core, secrets);
  const watch = new RepositoryWatch({ store: core.store, secrets, triggers, fetch: vi.fn() as unknown as typeof fetch });
  expect(() => watch.start(0, () => {})).toThrow(/interval/);
  expect(() => watch.start(1.5, () => {})).toThrow(/interval/);
  triggers.close();
});

it('a failing poll is reported, the timer keeps running, and stop cancels it', async () => {
  const triggers = new WorkflowTriggers(core, secrets);
  const fetchFn = vi.fn(async () => new Response('boom', { status: 500 }));
  const watch = new RepositoryWatch({ store: core.store, secrets, triggers, fetch: fetchFn as unknown as typeof fetch });
  const errors: string[] = [];
  const stop = watch.start(1000, (message) => errors.push(message));
  await vi.advanceTimersByTimeAsync(1000);
  expect(errors.length).toBe(1);
  expect(errors[0]).toMatch(/500/);
  await vi.advanceTimersByTimeAsync(1000);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  stop();
  await vi.advanceTimersByTimeAsync(5000);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  triggers.close();
});
