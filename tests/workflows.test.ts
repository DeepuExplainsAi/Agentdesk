import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Workflows, validateGraph, condition } from '../server/workflows';
import type { Graph } from '../shared/types';
let c: Core, r: Runtime, w: Workflows, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-workflows-'));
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
it('validates self links, duplicate edges and typed ports', () => {
  expect(() =>
    validateGraph({ ...graph, edges: [{ id: 'bad', from: 'n1', to: 'n1', type: 'text' }] }),
  ).toThrow('itself');
  expect(() => validateGraph({ ...graph, edges: [...graph.edges, graph.edges[0]] })).toThrow(
    'Already',
  );
  expect(() =>
    validateGraph({ ...graph, edges: [{ id: 'bad', from: 'n1', to: 'n2', type: 'image' }] }),
  ).toThrow('text');
  expect(condition('HELLO world', 'contains: hello')).toBe(true);
  expect(() => condition('x', 'x > unknown')).toThrow('Use');
});
it('protects revisions and stores immutable run snapshots', async () => {
  const workflow = await c.execute('workflow.create', { name: 'Test', graph });
  await c.execute('workflow.save', { id: workflow.id, name: 'Edited', revision: 0, graph });
  await expect(
    c.execute('workflow.save', { id: workflow.id, name: 'Stale', revision: 0, graph }),
  ).rejects.toThrow('Revision');
  const run = await c.execute('workflow.run', { id: workflow.id, requestId: 'request-1' });
  const again = await c.execute('workflow.run', { id: workflow.id, requestId: 'request-1' });
  expect(again.id).toBe(run.id);
  await new Promise((res) => setTimeout(res, 30));
  expect(c.require<any>('runs', run.id).status).toBe('approval');
  await c.execute('workflow.save', {
    id: workflow.id,
    name: 'New',
    revision: 1,
    graph: { ...graph, nodes: graph.nodes.map((n) => ({ ...n, text: 'changed' })) },
  });
  expect(c.require<any>('runs', run.id).graph.nodes[0].text).toBe('hello');
  await c.execute('workflow.decide', { id: run.id, nodeId: 'n2', approved: true });
  await new Promise((res) => setTimeout(res, 30));
  expect(c.require<any>('runs', run.id).status).toBe('done');
  expect(c.require<any>('runs', run.id).steps.at(-1).output).toContain('hello');
});
it('rejecting approval stops a run and stale decisions are refused', async () => {
  const workflow = await c.execute('workflow.create', { name: 'Test', graph });
  const run = await c.execute('workflow.run', { id: workflow.id, requestId: 'reject-1' });
  await new Promise((res) => setTimeout(res, 20));
  await c.execute('workflow.decide', { id: run.id, nodeId: 'n2', approved: false });
  expect(c.require<any>('runs', run.id).status).toBe('stopped');
  await expect(
    c.execute('workflow.decide', { id: run.id, nodeId: 'n2', approved: true }),
  ).rejects.toThrow('no longer');
});
