import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { WorkflowTriggers } from '../server/workflow-triggers';
import { repositoryEvent } from '../shared/workflow-event-adapters';

// Spec file 00 row 253 (AUD-00-253), slice F: a branch push is a repository event for every enabled repository trigger. A
// refused run (loop guard) does not stop the others, and a non-push payload is refused before any trigger is offered.
let dir: string;
let core: Core;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-repo-dispatch-'));
  core = new Core(new Store(dir));
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

const push = { ref: 'refs/heads/main', after: 'abc123', repository: { full_name: 'owner/app' } };

it('a branch push is offered to each enabled repository trigger and to no other kind', async () => {
  const triggers = new WorkflowTriggers(core);
  core.store.put('workflowTriggers', { id: 't-repo', workflowId: 'w1', kind: 'repository', enabled: true, cron: '', timezone: 'UTC' });
  core.store.put('workflowTriggers', { id: 't-repo-off', workflowId: 'w1', kind: 'repository', enabled: false, cron: '', timezone: 'UTC' });
  core.store.put('workflowTriggers', { id: 't-mail', workflowId: 'w1', kind: 'email', enabled: true, cron: '', timezone: 'UTC' });
  const spy = vi.spyOn(triggers, 'event').mockResolvedValue(null);
  await triggers.dispatchRepository(push);
  expect(spy).toHaveBeenCalledTimes(1);
  expect(spy).toHaveBeenCalledWith('t-repo', repositoryEvent(push));
  triggers.close();
});

it('a payload that is not a branch push is refused and no trigger is offered it', async () => {
  const triggers = new WorkflowTriggers(core);
  core.store.put('workflowTriggers', { id: 't-repo', workflowId: 'w1', kind: 'repository', enabled: true, cron: '', timezone: 'UTC' });
  const spy = vi.spyOn(triggers, 'event').mockResolvedValue(null);
  await expect(triggers.dispatchRepository({ ref: 'refs/tags/v1', after: 'x', repository: { full_name: 'o/a' } })).rejects.toThrow(/branch push/);
  expect(spy).not.toHaveBeenCalled();
  triggers.close();
});
