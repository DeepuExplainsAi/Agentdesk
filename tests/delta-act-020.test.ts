import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { it, expect } from 'vitest';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';
import { commandSchemas } from '../shared/contracts';

// 0.96.7 delta (DLT-ACT-020 / DLT-FEAT-10): per-node isolated-thread execution toggle.
function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/isolated-thread-'))));
}

it('the Action ID requires a node and a boolean', () => {
  const schema = (commandSchemas as any)['workflow.agent.runinthread.toggle'];
  expect(schema).toBeTruthy();
  expect(schema.safeParse({ id: 'w1', nodeId: 'n1', enabled: true }).success).toBe(true);
  expect(schema.safeParse({ id: 'w1', enabled: true }).success).toBe(false);
  expect(schema.safeParse({ id: 'w1', nodeId: 'n1', enabled: 'yes' }).success).toBe(false);
});

it('toggles isolated-thread execution for one node only', async () => {
  const core = workspace();
  const runtime = new Runtime(core);
  const workflows = new Workflows(core, runtime);
  const wf = await core.execute('workflow.create', { name: 'Isolated' });
  await core.execute('workflow.agent.runinthread.toggle', { id: wf.id, nodeId: 'n1', enabled: true });
  await core.execute('workflow.agent.runinthread.toggle', { id: wf.id, nodeId: 'n2', enabled: true });
  await core.execute('workflow.agent.runinthread.toggle', { id: wf.id, nodeId: 'n2', enabled: false });
  expect(core.require<any>('workflows', wf.id).isolatedThreadNodes).toEqual(['n1']);
  workflows.close();
  runtime.close();
  await new Promise((res) => setTimeout(res, 20));
  core.store.close();
});
