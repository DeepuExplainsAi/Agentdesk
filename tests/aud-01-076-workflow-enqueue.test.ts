import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { Workflows } from '../server/workflows';

// Spec file 01 section 7.1 (AUD-01-076), workflow source: an agent step writes its queued delivery before any run starts.
// Proof test: the workflow engine creates the step's delivery asynchronously. The runtime is a stub that never drains,
// so the first observed status of that delivery must be 'queued'. Passes on first run (disclosed).
it('a workflow agent step writes a queued delivery before any run starts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-workflow-enqueue-'));
  const core = new Core(new Store(dir));
  const idleRuntime = { schedule: () => undefined, active: new Map() } as any;
  try {
    new Workflows(core, idleRuntime);
    const agent = (await core.execute('agent.create', { name: 'Step agent', provider: 'demo', model: 'demo-v1' })) as any;
    const workflow = (await core.execute('workflow.create', {
      name: 'Proof flow',
      graph: {
        nodes: [{ id: 'step', kind: 'agent', name: 'Step', x: 0, y: 0, agentId: agent.id, text: 'workflow-step-marker' }],
        edges: [],
      },
    })) as any;
    core.handlers.get('workflow.run')!({ id: workflow.id, requestId: 'proof-wf-1', nodeId: undefined });
    const stepDelivery = async () => {
      for (let i = 0; i < 50; i++) {
        const found = core.snapshot().deliveries.find((d: any) => d.text.includes('workflow-step-marker'));
        if (found) return found;
        await new Promise((r) => setTimeout(r, 20));
      }
      return undefined;
    };
    const d = await stepDelivery();
    expect(d).toBeDefined();
    expect(d!.status).toBe('queued');
    expect(d!.agentId).toBe(agent.id);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
