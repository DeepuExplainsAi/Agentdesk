// AUD-04-007-B: the workflow save path applies the canvas graph caps: at most 200 nodes, 400 edges and 1 MiB of
// serialized graph. Over-limit graphs are refused before anything is stored.
import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Workflows } from '../server/workflows';
import { Runtime } from '../server/runtime';
import { CANVAS_LIMITS } from '../server/canvas-limits';

const node = (id: string) => ({ id, kind: 'asset', name: id, x: 0, y: 0, text: '' });

async function saveWith(nodeCount: number, edges: unknown[] = [], text = '') {
  const dir = mkdtempSync(join(tmpdir(), 'ad-canvas-save-'));
  const core = new Core(new Store(dir));
  new Workflows(core, new Runtime(core));
  try {
    core.store.put('workflows', {
      id: 'wf-canvas',
      name: 'Canvas',
      paused: false,
      revision: 0,
      graph: { nodes: [], edges: [] },
      updatedAt: 0,
    });
    const nodes = Array.from({ length: nodeCount }, (_, i) => ({ ...node('n' + i), text }));
    return await core.execute('workflow.save', {
      id: 'wf-canvas',
      name: 'Canvas',
      revision: 0,
      graph: { nodes, edges },
    } as any);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

it('the node cap is the spec value', () => {
  expect(CANVAS_LIMITS.nodes).toBe(200);
});

it('a graph of 200 nodes saves', async () => {
  await expect(saveWith(200)).resolves.toBeTruthy();
});

it('a graph of 201 nodes is refused by the graph schema', async () => {
  await expect(saveWith(201)).rejects.toThrow('200');
});

it('a serialized graph over 1 MiB is refused by the save path', async () => {
  // 200 nodes with 20,000-character text each is about 4 MB serialized, over the 1 MiB graph cap.
  await expect(saveWith(200, [], 'x'.repeat(20_000))).rejects.toThrow('Canvas is over its limits');
});
