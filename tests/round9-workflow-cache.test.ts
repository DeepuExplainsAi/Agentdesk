import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';
it('loop passes reuse only still-valid answers and execute again when inputs or agent context are fresher', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-pass-cache-')),
    core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    workflows = new Workflows(core, runtime);
  try {
    core.store.put('providers', { id: 'fixture', enabled: true, models: ['one'] });
    const agent = await core.execute('agent.create', {
      name: 'Loop model',
      provider: 'fixture',
      model: 'one',
    });
    let calls = 0;
    runtime.external = async (_a, _d, delta) => {
      calls++;
      delta('answer-' + calls);
    };
    const constantBody = {
      nodes: [
        { id: 'seed', kind: 'prompt', name: 'Seed', text: 'constant input', x: 0, y: 0 },
        {
          id: 'answer',
          kind: 'model',
          name: 'Answer',
          text: 'answer',
          agentId: agent.id,
          x: 0,
          y: 0,
        },
        { id: 'out', kind: 'output', name: 'Out', text: '', x: 0, y: 0 },
      ],
      edges: [
        { id: 'seed-answer', from: 'seed', to: 'answer', type: 'text' },
        { id: 'answer-out', from: 'answer', to: 'out', type: 'text' },
      ],
    };
    const execute = async (body: any) => {
      const w = await core.execute('workflow.create', {
        name: 'Passes',
        graph: {
          nodes: [
            { id: 'passes', kind: 'loop', name: 'Pass', text: '', x: 0, y: 0, iterations: 3, body },
          ],
          edges: [],
        },
      });
      const run = await core.execute('workflow.run', { id: w.id, requestId: w.id });
      const end = Date.now() + 3000;
      while (core.require<any>('runs', run.id).status === 'running' && Date.now() < end)
        await new Promise((r) => setTimeout(r, 5));
      const done = core.require<any>('runs', run.id);
      expect(done.status).toBe('done');
      return done;
    };
    const cached = await execute(constantBody);
    expect(calls).toBe(1);
    expect(cached.steps.filter((s: any) => s.cachedFrom)).toHaveLength(2);
    const prior = calls;
    const fresh = await execute({
      nodes: [
        {
          id: 'evolving',
          kind: 'model',
          name: 'Evolving',
          text: 'Continue',
          agentId: agent.id,
          x: 0,
          y: 0,
        },
      ],
      edges: [],
    });
    expect(calls - prior).toBe(3);
    expect(fresh.steps.some((s: any) => s.cachedFrom)).toBe(false);
    let changed = false;
    const before = calls;
    runtime.external = async (_a, _d, delta) => {
      calls++;
      delta('changed-context');
      if (!changed) {
        changed = true;
        await core.execute('agent.update', {
          id: agent.id,
          instructions: 'new instructions invalidate earlier answer',
        });
      }
    };
    const invalidated = await execute(constantBody);
    expect(calls - before).toBe(2);
    expect(invalidated.steps.filter((s: any) => s.cachedFrom)).toHaveLength(1);
  } finally {
    workflows.close();
    runtime.close();
    await runtime.settle();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
