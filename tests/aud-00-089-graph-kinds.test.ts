import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { commandSchemas } from '../shared/contracts';
import { Workflows } from '../server/workflows';
import { Runtime } from '../server/runtime';

// Spec file 01 row 89 (AUD-01-089): the graph has twelve node kinds; the two added here are the static asset and the
// image generator. A static asset node outputs its configured asset reference.
const node = (id: string, kind: string, extra: Record<string, unknown> = {}) => ({
  id,
  kind,
  name: id,
  x: 0,
  y: 0,
  text: '',
  ...extra,
});

it('the workflow schema accepts the static asset and image generator kinds', () => {
  const graph = {
    nodes: [node('a', 'asset', { text: 'LOGO' }), node('g', 'image', { text: 'a red fox' })],
    edges: [{ id: 'e', from: 'a', to: 'g', type: 'image' }],
  };
  const saved = commandSchemas['workflow.save'].parse({ id: 'wf-kinds', name: 'Kinds', revision: 0, graph });
  expect(saved.graph.nodes.map((n: any) => n.kind)).toEqual(['asset', 'image']);
});

it('a static asset node outputs its configured asset reference to the next step', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-asset-node-'));
  const core = new Core(new Store(dir));
  const workflows = new Workflows(core, new Runtime(core));
  try {
    core.store.put('workflows', {
      id: 'wf-asset',
      name: 'Asset',
      paused: false,
      graph: {
        nodes: [node('t', 'trigger', { text: 'go' }), node('a', 'asset', { text: 'LOGO-REF' }), node('o', 'output', { outputMode: 'result' })],
        edges: [
          { id: 'e1', from: 't', to: 'a', type: 'text' },
          { id: 'e2', from: 'a', to: 'o', type: 'text' },
        ],
      },
    });
    const run: any = await core.execute('workflow.run', { id: 'wf-asset', requestId: 'asset-1' });
    await workflows.advance(run.id);
    const finished: any = core.store.get('runs', run.id);
    const out = finished.steps.find((s: any) => s.nodeId === 'o');
    expect(out?.output).toBe('LOGO-REF');
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
