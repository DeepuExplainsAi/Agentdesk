import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { it, expect } from 'vitest';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { commandSchemas } from '../shared/contracts';
import { triggerDecision } from '../server/workflow-concurrency';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';

// 0.96.7 delta (DLT-ACT-018 / DLT-FEAT-10): workflow.concurrency.configure stores the overlap mode
// (skip default, queue, or parallel) and the parallel limit (2 to 10, default 3) on the workflow.
function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/concurrency-'))));
}

it('the Action ID validates mode and limit and defaults the limit to 3', () => {
  const schema = (commandSchemas as any)['workflow.concurrency.configure'];
  expect(schema).toBeTruthy();
  const ok = schema.parse({ id: 'w1', mode: 'parallel' });
  expect(ok.limit).toBe(3);
  expect(schema.safeParse({ id: 'w1', mode: 'parallel', limit: 10 }).success).toBe(true);
  expect(schema.safeParse({ id: 'w1', mode: 'parallel', limit: 1 }).success).toBe(false);
  expect(schema.safeParse({ id: 'w1', mode: 'parallel', limit: 11 }).success).toBe(false);
  expect(schema.safeParse({ id: 'w1', mode: 'restart' }).success).toBe(false);
});

it('stores the concurrency settings on the workflow and the overlap decision follows them', async () => {
  const core = workspace();
  const runtime = new Runtime(core);
  const workflows = new Workflows(core, runtime);
  const wf = await core.execute('workflow.create', { name: 'Overlap' });
  await core.execute('workflow.concurrency.configure', { id: wf.id, mode: 'parallel', limit: 5 });
  const stored = core.require<any>('workflows', wf.id).concurrency;
  expect(stored).toEqual({ mode: 'parallel', limit: 5 });
  expect(triggerDecision({ mode: stored.mode, active: 4, limit: stored.limit })).toBe('start');
  expect(triggerDecision({ mode: stored.mode, active: 5, limit: stored.limit })).toBe('queue');
  workflows.close();
  runtime.close();
  await new Promise((res) => setTimeout(res, 20));
  core.store.close();
});
