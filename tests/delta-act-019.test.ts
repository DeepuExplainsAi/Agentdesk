import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { it, expect } from 'vitest';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { commandSchemas } from '../shared/contracts';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';

// 0.96.7 delta (DLT-ACT-019, feature row DLT-FEAT-10): workflow.runs.drawer.act lists workflow runs
// with search and filters, and stops every active run (stop-all). Finished runs are not changed.
function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/runs-drawer-'))));
}

it('the Action ID validates the action, status and workflow filter', () => {
  const schema = (commandSchemas as any)['workflow.runs.drawer.act'];
  expect(schema).toBeTruthy();
  expect(schema.safeParse({ action: 'list' }).success).toBe(true);
  expect(schema.safeParse({ action: 'stopAll', workflowId: 'w1' }).success).toBe(true);
  expect(schema.safeParse({ action: 'delete' }).success).toBe(false);
  expect(schema.safeParse({ action: 'list', status: 'pending' }).success).toBe(false);
  expect(schema.safeParse({ action: 'list', query: 'x'.repeat(201) }).success).toBe(false);
});

it('lists runs filtered by status and text, and stop-all ends only active runs', async () => {
  const core = workspace();
  const runtime = new Runtime(core);
  const workflows = new Workflows(core, runtime);
  const wf = (await core.execute('workflow.create', { name: 'Nightly digest' })) as any;
  const other = (await core.execute('workflow.create', { name: 'Invoice sync' })) as any;
  // The engine advances every running run on each change, and a zero-node run completes at once.
  // Closing it keeps the seeded run states; the handlers stay registered.
  workflows.close();
  const run = (id: string, workflowId: string, status: string) =>
    core.store.put('runs', { id, workflowId, graph: { nodes: [], edges: [] }, status, steps: [], createdAt: 1 } as any);
  run('r-active', wf.id, 'running');
  run('r-approval', wf.id, 'approval');
  run('r-done', wf.id, 'done');
  run('r-other', other.id, 'running');

  const running = (await core.execute('workflow.runs.drawer.act', { action: 'list', status: 'running' })) as any;
  expect(running.runs.map((r: any) => r.id).sort()).toEqual(['r-active', 'r-other']);
  const byName = (await core.execute('workflow.runs.drawer.act', { action: 'list', query: 'digest' })) as any;
  expect(byName.runs.map((r: any) => r.id).sort()).toEqual(['r-active', 'r-approval', 'r-done']);
  const byWorkflow = (await core.execute('workflow.runs.drawer.act', { action: 'list', workflowId: other.id })) as any;
  expect(byWorkflow.runs.map((r: any) => r.id)).toEqual(['r-other']);

  const stopped = (await core.execute('workflow.runs.drawer.act', { action: 'stopAll', workflowId: wf.id })) as any;
  expect(stopped.stopped).toBe(2);
  expect(core.require<any>('runs', 'r-active').status).toBe('stopped');
  expect(core.require<any>('runs', 'r-approval').status).toBe('stopped');
  expect(core.require<any>('runs', 'r-done').status).toBe('done');
  expect(core.require<any>('runs', 'r-other').status).toBe('running');

  workflows.close();
  runtime.close();
  await new Promise((res) => setTimeout(res, 20));
  core.store.close();
});
