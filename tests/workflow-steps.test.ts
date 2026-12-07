import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';
import { WorkflowTriggers } from '../server/workflow-triggers';
import { workspaceBackup, restoreWorkspace } from '../server/backup';
import type { Graph, WorkflowRun } from '../shared/types';
let core: Core, runtime: Runtime, workflows: Workflows;
beforeEach(() => {
  core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-workflow-steps-'))));
  runtime = new Runtime(core);
  workflows = new Workflows(core, runtime);
});
afterEach(async () => {
  workflows.close();
  runtime.close();
  await runtime.settle();
  core.store.close();
});
const graph: Graph = {
  nodes: [
    { id: 'input', kind: 'prompt', name: 'Context', x: 0, y: 0, text: 'Actual preceding context' },
    {
      id: 'output',
      kind: 'output',
      name: 'Receipt',
      x: 300,
      y: 0,
      text: '',
      outputMode: 'result',
      outputTitle: 'Result title',
    },
  ],
  edges: [{ id: 'link', from: 'input', to: 'output', type: 'text' }],
};
async function terminal(id: string) {
  await expect.poll(() => core.require<WorkflowRun>('runs', id).status).not.toBe('running');
  return core.require<WorkflowRun>('runs', id);
}
it('runs only the selected step, requires matching preceding results and protects idempotency scope', async () => {
  const workflow = await core.execute('workflow.create', { name: 'Step scope', graph });
  await expect(
    core.execute('workflow.run', { id: workflow.id, requestId: 'missing-input', nodeId: 'output' }),
  ).rejects.toThrow('preceding');
  expect(core.snapshot().runs).toHaveLength(0);
  const first = await core.execute('workflow.run', {
    id: workflow.id,
    requestId: 'input-request',
    nodeId: 'input',
  });
  expect((await terminal(first.id)).steps.map((step) => step.nodeId)).toEqual(['input']);
  expect(
    (
      await core.execute('workflow.run', {
        id: workflow.id,
        requestId: 'input-request',
        nodeId: 'input',
      })
    ).id,
  ).toBe(first.id);
  await expect(
    core.execute('workflow.run', { id: workflow.id, requestId: 'input-request', nodeId: 'output' }),
  ).rejects.toThrow('scope');
  const second = await core.execute('workflow.run', {
    id: workflow.id,
    requestId: 'output-request',
    nodeId: 'output',
  });
  const result = await terminal(second.id);
  expect(result).toMatchObject({
    targetNodeId: 'output',
    initialInput: 'Actual preceding context',
    status: 'done',
  });
  expect(result.graph.nodes).toHaveLength(1);
  expect(result.steps).toMatchObject([{ nodeId: 'output', output: 'Actual preceding context' }]);
  await core.execute('workflow.save', {
    id: workflow.id,
    name: workflow.name,
    revision: 0,
    graph: {
      ...graph,
      nodes: graph.nodes.map((node) => ({
        ...node,
        text: node.id === 'input' ? 'New context' : node.text,
      })),
    },
  });
  await expect(
    core.execute('workflow.run', { id: workflow.id, requestId: 'stale-input', nodeId: 'output' }),
  ).rejects.toThrow('preceding');
  await expect(
    core.execute('workflow.run', { id: workflow.id, requestId: 'unknown-step', nodeId: 'missing' }),
  ).rejects.toThrow('runnable');
});
it('uses an explicit output body instead of appending prior input, and restores isolated run metadata without executing', async () => {
  const workflow = await core.execute('workflow.create', {
    name: 'Output override',
    graph: {
      ...graph,
      nodes: graph.nodes.map((node) =>
        node.id === 'output'
          ? { ...node, text: 'Authored body', outputMode: 'notification' }
          : node,
      ),
    },
  });
  const run = await core.execute('workflow.run', { id: workflow.id, requestId: 'output-body' });
  expect((await terminal(run.id)).steps.at(-1)?.output).toBe('Authored body');
  const target = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-workflow-restore-'))));
  try {
    const step = await core.execute('workflow.run', {
      id: workflow.id,
      requestId: 'isolated-body',
      nodeId: 'output',
    });
    await terminal(step.id);
    const backup = workspaceBackup(core);
    const corrupt = structuredClone(backup);
    const isolated = corrupt.data.runs.find((run: WorkflowRun) => run.id === step.id);
    isolated.targetNodeId = 'wrong-node';
    corrupt.sha256 = createHash('sha256').update(JSON.stringify(corrupt.data)).digest('hex');
    expect(() => restoreWorkspace(target, corrupt)).toThrow('scope');
    expect(target.snapshot().workflows).toHaveLength(0);
    restoreWorkspace(target, backup);
    expect(target.require<WorkflowRun>('runs', step.id)).toMatchObject({
      targetNodeId: 'output',
      initialInput: 'Actual preceding context',
      status: 'done',
    });
    expect(target.require<WorkflowRun>('runs', step.id).sourceGraphDigest).toMatch(
      /^[a-f0-9]{64}$/,
    );
    expect(target.snapshot().deliveries).toHaveLength(0);
  } finally {
    target.store.close();
  }
});
it('stops a real queued agent delivery without completing or executing another node', async () => {
  runtime.close();
  const agent = await core.execute('agent.create', { name: 'Queued workflow agent' });
  const workflow = await core.execute('workflow.create', {
    name: 'Queued step',
    graph: {
      nodes: [
        {
          id: 'agent',
          kind: 'agent',
          name: 'Worker',
          x: 0,
          y: 0,
          text: 'Queued task',
          agentId: agent.id,
        },
        {
          id: 'unrelated',
          kind: 'output',
          name: 'Unrelated',
          x: 300,
          y: 0,
          text: 'Do not execute',
        },
      ],
      edges: [],
    },
  });
  const run = await core.execute('workflow.run', {
    id: workflow.id,
    requestId: 'queued-step',
    nodeId: 'agent',
  });
  await expect
    .poll(() => core.require<WorkflowRun>('runs', run.id).steps[0]?.deliveryId)
    .toBeTruthy();
  const deliveryId = core.require<WorkflowRun>('runs', run.id).steps[0].deliveryId!;
  expect(core.getDelivery(deliveryId).status).toBe('queued');
  await core.execute('workflow.stop', { id: run.id });
  expect(core.require<WorkflowRun>('runs', run.id).status).toBe('stopped');
  expect(core.getDelivery(deliveryId).status).toBe('stopped');
  expect(core.require<WorkflowRun>('runs', run.id).steps.map((step) => step.nodeId)).toEqual([
    'agent',
  ]);
});
it('pauses automatic schedule and webhook delivery without disabling explicit manual runs', async () => {
  const workflow = await core.execute('workflow.create', { name: 'Activation boundary', graph });
  const triggers = new WorkflowTriggers(core);
  try {
    const hook = await core.execute('workflow.trigger', {
      id: workflow.id,
      kind: 'webhook',
      enabled: true,
      cron: '0 8 * * *',
      timezone: 'UTC',
    });
    const schedule = await core.execute('workflow.trigger', {
      id: workflow.id,
      kind: 'schedule',
      enabled: true,
      cron: '0 8 * * *',
      timezone: 'UTC',
    });
    await core.execute('workflow.save', {
      id: workflow.id,
      name: workflow.name,
      graph,
      revision: 0,
      paused: true,
    });
    await expect(
      triggers.webhook(hook.id, hook.secret, { requestId: 'paused-hook' }),
    ).rejects.toThrow('paused');
    await triggers.tick(schedule.nextRun + 1);
    expect(core.snapshot().runs).toHaveLength(0);
    const manual = await core.execute('workflow.run', {
      id: workflow.id,
      requestId: 'manual-paused',
    });
    expect((await terminal(manual.id)).status).toBe('done');
  } finally {
    triggers.close();
  }
});

it('isolated joins use only the latest eligible branch instead of requiring both condition outcomes', async () => {
  const workflow = await core.execute('workflow.create', {
    name: 'Conditional join',
    graph: {
      nodes: [
        { id: 'input', kind: 'prompt', name: 'Input', x: 0, y: 0, text: 'Eligible context' },
        {
          id: 'branch',
          kind: 'condition',
          name: 'Choice',
          x: 250,
          y: 0,
          text: '',
          check: 'not-empty',
        },
        {
          id: 'output',
          kind: 'output',
          name: 'Join',
          x: 500,
          y: 0,
          text: '',
          outputMode: 'result',
        },
      ],
      edges: [
        { id: 'source', from: 'input', to: 'branch', type: 'text' },
        { id: 'yes', from: 'branch', to: 'output', type: 'text', branch: 'yes' },
        { id: 'no', from: 'branch', to: 'output', type: 'text', branch: 'no' },
      ],
    },
  });
  const full = await core.execute('workflow.run', {
    id: workflow.id,
    requestId: 'conditional-full',
  });
  expect((await terminal(full.id)).steps.at(-1)?.output).toBe('Eligible context');
  const isolated = await core.execute('workflow.run', {
    id: workflow.id,
    requestId: 'conditional-step',
    nodeId: 'output',
  });
  expect((await terminal(isolated.id)).steps).toMatchObject([
    { nodeId: 'output', output: 'Eligible context' },
  ]);
});
