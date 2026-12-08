import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Depth } from '../server/depth';
import { Workflows } from '../server/workflows';
import { Secrets } from '../server/secrets';
import { registerRunner, type Definition } from '../server/runner';
import type { WorkflowRun } from '../shared/types';
import type { RuntimeReleaseManager } from '../server/runtime-release';

// Capture the real manager solely to exercise its actual registered hold/idle callbacks.
const captured = vi.hoisted(() => ({ manager: undefined as RuntimeReleaseManager | undefined }));
vi.mock('../server/runtime-release', async (original) => {
  const actual = await original<typeof import('../server/runtime-release')>();
  return {
    ...actual,
    RuntimeReleaseManager: class extends actual.RuntimeReleaseManager {
      constructor(...args: ConstructorParameters<typeof actual.RuntimeReleaseManager>) {
        super(...args);
        captured.manager = this;
      }
    },
  };
});

async function fixture(
  gated: boolean,
  run: (value: {
    core: Core;
    runtime: Runtime;
    dir: string;
    provider: string;
    depth: Depth;
    workflows: Workflows;
  }) => Promise<void>,
) {
  const dir = mkdtempSync(join(tmpdir(), 'runner-closure-'));
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  const depth = new Depth(core, runtime);
  const workflows = new Workflows(core, runtime);
  registerRunner(core, new Secrets(core.store), runtime);
  try {
    const provider = await core.execute('runner.save', {
      name: 'Closure fixture',
      command: process.execPath,
      args: [resolve('tests/fixtures/runner-events.mjs'), ...(gated ? [dir] : [])],
      models: ['fixture'],
      enabled: true,
    });
    await run({ core, runtime, dir, provider: provider.id, depth, workflows });
  } finally {
    depth.close();
    workflows.close();
    runtime.close();
    await Promise.all([depth.settle(), runtime.settle()]);
    await vi.waitFor(() => expect(workflows.locks.size).toBe(0));
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

it('attributes overlapping same-name IDs, legacy-name collisions and unmatched terminal reports safely', () =>
  fixture(false, async ({ core, runtime, provider }) => {
    const agent = await core.execute('agent.create', {
      name: 'Trace fixture',
      provider,
      model: 'fixture',
    });
    const delivery = await core.execute('message.send', {
      agentId: agent.id,
      text: 'tools',
      clientMessageId: 'trace',
    });
    await vi.waitFor(() => expect(core.getDelivery(delivery.id).status).toBe('complete'));
    const steps = core.getDelivery(delivery.id).workSteps!;
    expect(steps.map((s) => s.outcome)).toEqual(['done', 'error', 'error', 'done', 'unknown']);
    expect(new Set(steps.map((s) => s.id)).size).toBe(5);
    expect(steps.every((s) => s.tool === 'Runner tool')).toBe(true);
    expect(steps.every((s) => s.durationMs >= 0)).toBe(true);
    await runtime.settle();
  }));

it('drains actual Depth and workflow synthetic calls and releases counts on success, abort and failure', () =>
  fixture(true, async ({ core, runtime, provider, dir, depth }) => {
    const agent = await core.execute('agent.create', {
      name: 'Direct fixture',
      provider,
      model: 'fixture',
    });
    const side = depth.ask(agent.id, 'side');
    const workflow = await core.execute('workflow.create', {
      name: 'Drain fixture',
      graph: {
        nodes: [
          {
            id: 'model',
            kind: 'model',
            name: 'Model',
            x: 0,
            y: 0,
            agentId: agent.id,
            text: 'workflow',
          },
        ],
        edges: [],
      },
    });
    const run = await core.execute('workflow.run', { id: workflow.id, requestId: 'drain' });
    await vi.waitFor(() => {
      expect(existsSync(join(dir, 'side-started'))).toBe(true);
    });
    expect(existsSync(join(dir, 'workflow-started'))).toBe(false);
    expect(core.snapshot().deliveries).toHaveLength(0);
    const options = captured.manager!.options;
    options.hold(provider, true);
    let drained = false;
    const idle = options.idle(provider).then(() => {
      drained = true;
    });
    await expect(depth.ask(agent.id, 'blocked')).rejects.toThrow('activation in progress');
    expect(existsSync(join(dir, 'blocked-started'))).toBe(false);
    await new Promise((r) => setTimeout(r, 50));
    expect(drained).toBe(false);
    writeFileSync(join(dir, 'side-finish'), 'finish');
    await expect(side).resolves.toBe('Fixture response');
    await vi.waitFor(() => expect(existsSync(join(dir, 'workflow-started'))).toBe(true));
    await new Promise((r) => setTimeout(r, 50));
    expect(drained).toBe(false); // One completed call must not hide the queued-then-running workflow call.
    await core.execute('workflow.stop', { id: run.id });
    await idle;
    expect(drained).toBe(true);
    expect(core.require<WorkflowRun>('runs', run.id).status).toBe('stopped');
    options.hold(provider, false);
    expect(runtime.heldProviders.has(provider)).toBe(false);
    await expect(depth.ask(agent.id, 'crash')).rejects.toThrow();
    await options.idle(provider);
    // Also cover a synchronous failure before runJsonLines creates a child.
    core.store.put('runners', { ...core.require<Definition>('runners', provider), enabled: false });
    await expect(depth.ask(agent.id, 'disabled')).rejects.toThrow('Runner disabled');
    await options.idle(provider);
  }));
