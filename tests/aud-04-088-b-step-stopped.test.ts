import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';
import type { Graph } from '../shared/types';

// AUD-04-088-B: stopping a run marks the step that was waiting (approval) or running as "stopped", so the step
// state matches the run state. Steps already done or skipped keep their state.
let c: Core, r: Runtime, w: Workflows, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-step-stop-'));
  c = new Core(new Store(dir));
  r = new Runtime(c);
  w = new Workflows(c, r);
});
afterEach(async () => {
  w.close();
  r.close();
  await new Promise((res) => setTimeout(res, 20));
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});
const graph: Graph = {
  nodes: [
    { id: 'n1', kind: 'prompt', name: 'Input', x: 0, y: 0, text: 'hello' },
    { id: 'n2', kind: 'approval', name: 'Review', x: 300, y: 0, text: 'Check' },
    { id: 'n3', kind: 'output', name: 'Done', x: 600, y: 0, text: 'Approved' },
  ],
  edges: [
    { id: 'e1', from: 'n1', to: 'n2', type: 'text' },
    { id: 'e2', from: 'n2', to: 'n3', type: 'text' },
  ],
};

it('stopping a run at an approval marks that waiting step stopped and keeps finished steps', async () => {
  const workflow = await c.execute('workflow.create', { name: 'Stop', graph });
  const run = await c.execute('workflow.run', { id: workflow.id, requestId: 'stop-1' });
  await new Promise((res) => setTimeout(res, 30));
  expect(c.require<any>('runs', run.id).status).toBe('approval');
  await c.execute('workflow.stop', { id: run.id });
  const stored = c.require<any>('runs', run.id);
  expect(stored.status).toBe('stopped');
  const waiting = stored.steps.find((s: any) => s.nodeId === 'n2');
  expect(waiting.status).toBe('stopped');
  const finished = stored.steps.find((s: any) => s.nodeId === 'n1');
  expect(finished.status).toBe('done');
});
