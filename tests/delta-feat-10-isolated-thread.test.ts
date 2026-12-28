import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { Workflows } from '../server/workflows';

// 0.96.7 delta (DLT-FEAT-10, per-node isolated-thread execution toggle).
// Design choice (recorded in the build note): a node with the toggle on runs in its own thread, one per workflow
// node (not the agent's main thread). Runs share that thread. The 50-open-threads cap is not used up per run.
// Off keeps the agent's thread.
async function firstDelivery(core: Core, marker: string) {
  for (let i = 0; i < 50; i++) {
    const found = core.snapshot().deliveries.find((d: any) => d.text.includes(marker));
    if (found) return found as any;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error('step delivery not written');
}

it('an isolated-thread node writes its delivery to a thread of its own, not the agent thread', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-isolated-thread-'));
  const core = new Core(new Store(dir));
  const idleRuntime = { schedule: () => undefined, active: new Map() } as any;
  try {
    new Workflows(core, idleRuntime);
    const agent = (await core.execute('agent.create', { name: 'Thread agent', provider: 'demo', model: 'demo-v1' })) as any;
    const graph = {
      nodes: [{ id: 'step', kind: 'agent', name: 'Step', x: 0, y: 0, agentId: agent.id, text: 'isolated-marker-a' }],
      edges: [],
    };
    const wf = (await core.execute('workflow.create', { name: 'Isolated flow', graph })) as any;
    await core.execute('workflow.agent.runinthread.toggle', { id: wf.id, nodeId: 'step', enabled: true });
    core.handlers.get('workflow.run')!({ id: wf.id, requestId: 'iso-run-1', nodeId: undefined });
    const first = await firstDelivery(core, 'isolated-marker-a');
    expect(first.conversationId).not.toBe(agent.id);
    expect(first.conversationId.startsWith('wf-')).toBe(true);

    // The idle runtime never completes the first step, so stop the first run before the second starts.
    await core.execute('workflow.stop', { id: core.store.all<any>('runs')[0].id });
    const graphB = { ...graph, nodes: [{ ...graph.nodes[0], text: 'isolated-marker-b' }] };
    await core.execute('workflow.save', { id: wf.id, name: 'Isolated flow', graph: graphB, revision: core.require<any>('workflows', wf.id).revision });
    core.handlers.get('workflow.run')!({ id: wf.id, requestId: 'iso-run-2', nodeId: undefined });
    const second = await firstDelivery(core, 'isolated-marker-b');
    expect(second.conversationId).toBe(first.conversationId);
    const thread = core.require<any>('threads', first.conversationId);
    expect(thread.agentId).toBe(agent.id);
    expect(thread.archived).toBe(false);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a node with the toggle off keeps the agent thread', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-isolated-off-'));
  const core = new Core(new Store(dir));
  const idleRuntime = { schedule: () => undefined, active: new Map() } as any;
  try {
    new Workflows(core, idleRuntime);
    const agent = (await core.execute('agent.create', { name: 'Shared agent', provider: 'demo', model: 'demo-v1' })) as any;
    const wf = (await core.execute('workflow.create', {
      name: 'Shared flow',
      graph: { nodes: [{ id: 'step', kind: 'agent', name: 'Step', x: 0, y: 0, agentId: agent.id, text: 'shared-marker' }], edges: [] },
    })) as any;
    core.handlers.get('workflow.run')!({ id: wf.id, requestId: 'shared-run-1', nodeId: undefined });
    const d = await firstDelivery(core, 'shared-marker');
    expect(d.conversationId).toBe(agent.id);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
