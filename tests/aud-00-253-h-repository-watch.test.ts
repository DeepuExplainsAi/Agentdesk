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

// Spec file 00 row 253 (AUD-00-253), slice H: the repository watch reads the watched repositories and the token from the
// source hosting connector (AUD-03-087) and offers each new branch push to the repository triggers. With no connector saved,
// a tick makes no request.
let dir: string;
let core: Core;
let secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-repo-watch-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

const page = (items: unknown[]) => new Response(JSON.stringify(items), { status: 200 });

it('a new push to a watched repository is offered to the enabled repository trigger, with the connector token', async () => {
  saveAccount(core.store, secrets, 'source-hosting', 'octo', { accessToken: 'tok-9' }, { scopes: ['repo'], watchRepositories: ['owner/app'] });
  const triggers = new WorkflowTriggers(core, secrets);
  core.store.put('workflowTriggers', { id: 't-repo', workflowId: 'w1', kind: 'repository', enabled: true, cron: '', timezone: 'UTC' });
  const spy = vi.spyOn(triggers, 'event').mockResolvedValue(null);
  const fetchFn = vi.fn(async (_url: string, init?: { headers?: Record<string, string> }) => {
    void init;
    return fetchFn.mock.calls.length === 1
      ? page([])
      : page([{ id: 'e9', type: 'PushEvent', repo: { name: 'owner/app' }, payload: { ref: 'refs/heads/main', head: 'c0ffee' } }]);
  });
  const watch = new RepositoryWatch({ store: core.store, secrets, triggers, fetch: fetchFn as unknown as typeof fetch });
  expect(await watch.tick()).toBe(0);
  expect(await watch.tick()).toBe(1);
  expect(spy).toHaveBeenCalledWith('t-repo', expect.objectContaining({ kind: 'repository', repository: 'owner/app', branch: 'main' }));
  expect(fetchFn.mock.calls[1][1]?.headers?.Authorization).toBe('Bearer tok-9');
  triggers.close();
});

it('with no source hosting connector saved, a tick makes no request', async () => {
  const triggers = new WorkflowTriggers(core, secrets);
  const fetchFn = vi.fn(async () => page([]));
  const watch = new RepositoryWatch({ store: core.store, secrets, triggers, fetch: fetchFn as unknown as typeof fetch });
  expect(await watch.tick()).toBe(0);
  expect(fetchFn).not.toHaveBeenCalled();
  triggers.close();
});
