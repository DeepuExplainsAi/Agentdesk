import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { WorkflowTriggers } from '../server/workflow-triggers';

// Spec file 01 row 91 (AUD-01-091): a repository-triggered workflow runs at most 3 times per target in 10 minutes.
it('a fourth repository-triggered run on one branch inside 10 minutes is refused by the loop guard', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-repo-guard-'));
  const core = new Core(new Store(dir));
  const triggers = new WorkflowTriggers(core);
  try {
    core.store.put('workflows', { id: 'wf-repo', paused: false });
    core.store.put('workflowTriggers', { id: 'trg-repo', kind: 'repository', enabled: true, workflowId: 'wf-repo' });
    const push = (n: number) => ({
      id: `repo-${n}`,
      kind: 'repository' as const,
      repository: 'octo/app',
      branch: 'main',
    });
    const outcomes: string[] = [];
    for (let n = 1; n <= 4; n++) {
      outcomes.push(await triggers.event('trg-repo', push(n)).then(() => 'ran', (e) => String(e?.message ?? e)));
    }
    expect(outcomes[3]).toMatch(/loop guard/i);
    expect(outcomes.slice(0, 3).some((o) => /loop guard/i.test(o))).toBe(false);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
