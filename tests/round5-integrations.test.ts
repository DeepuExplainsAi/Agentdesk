import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';
import { expandGraph } from '../server/workflow-expansion';
import { WorkflowTriggers } from '../server/workflow-triggers';
import { registerMcp, mcpExchange } from '../server/mcp-client';
import { Auth } from '../server/auth';
import type { Graph } from '../shared/types';
let core: Core, runtime: Runtime, workflows: Workflows, triggers: WorkflowTriggers, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-integrations-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  workflows = new Workflows(core, runtime);
  triggers = new WorkflowTriggers(core);
  registerMcp(core);
});
afterEach(async () => {
  triggers.close();
  workflows.close();
  runtime.close();
  await new Promise((r) => setTimeout(r, 25));
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});
const body: Graph = {
  nodes: [{ id: 'body-output', kind: 'output', name: 'Append', x: 0, y: 0, text: 'one' }],
  edges: [],
};
it('runs structured groups and bounded loops and rejects excessive expansion or arbitrary cycles', async () => {
  const graph: Graph = {
    nodes: [
      {
        id: 'group',
        kind: 'group',
        name: 'Grouped loop',
        x: 0,
        y: 0,
        text: '',
        body: {
          nodes: [
            {
              id: 'loop',
              kind: 'loop',
              name: 'Three iterations',
              x: 0,
              y: 0,
              text: '',
              body,
              iterations: 3,
            },
          ],
          edges: [],
        },
      },
    ],
    edges: [],
  };
  expect(expandGraph(graph).nodes).toHaveLength(3);
  const w = await core.execute('workflow.create', { name: 'Loop', graph });
  const run = await core.execute('workflow.run', { id: w.id, requestId: 'loop-run' });
  for (let i = 0; i < 100; i++) {
    if (core.require<any>('runs', run.id).status === 'done') break;
    await new Promise((r) => setTimeout(r, 10));
  }
  const done = core.require<any>('runs', run.id);
  expect(done.status).toBe('done');
  expect(done.steps.at(-1).output.match(/one/g)).toHaveLength(3);
  await expect(
    core.execute('workflow.create', {
      name: 'Too many',
      graph: {
        nodes: [
          { id: 'loop', kind: 'loop', name: 'Bad', x: 0, y: 0, text: '', body, iterations: 11 },
        ],
        edges: [],
      },
    }),
  ).rejects.toThrow();
});
it('authenticates secret webhook triggers, deduplicates request IDs, rotates/disables secrets and deduplicates schedules', async () => {
  const w = await core.execute('workflow.create', { name: 'Triggered', graph: body });
  const hook = await core.execute('workflow.trigger', { id: w.id, kind: 'webhook', enabled: true });
  await expect(triggers.webhook(hook.id, 'wrong', { requestId: 'event1' })).rejects.toThrow(
    'credential',
  );
  const run = await triggers.webhook(hook.id, hook.secret, { requestId: 'event1' });
  const replay = await triggers.webhook(hook.id, hook.secret, { requestId: 'event1' });
  expect(replay.id).toBe(run.id);
  await new Promise((r) => setTimeout(r, 30));
  const rotated = await core.execute('workflow.trigger', {
    id: w.id,
    kind: 'webhook',
    enabled: true,
  });
  await expect(triggers.webhook(hook.id, hook.secret, { requestId: 'event2' })).rejects.toThrow(
    'credential',
  );
  expect(rotated.secret).not.toBe(hook.secret);
  const schedule = await core.execute('workflow.trigger', {
    id: w.id,
    kind: 'schedule',
    enabled: true,
    cron: '* * * * *',
    timezone: 'UTC',
  });
  await triggers.tick(schedule.nextRun);
  await triggers.tick(schedule.nextRun);
  expect(
    core.store.all<any>('runs').filter((r) => r.requestId?.startsWith('schedule-')),
  ).toHaveLength(1);
  expect(JSON.stringify(await core.execute('workflow.triggers'))).not.toContain(rotated.secret);
});
it('uses owner-added argv-only MCP processes, requires a one-time tool approval and strips server-only credentials', async () => {
  vi.stubEnv('OPENROUTER_API_KEY', 'fixture-must-not-inherit');
  const server = await core.execute('mcp.save', {
    name: 'Fixture',
    executable: process.execPath,
    args: [resolve('tests/fixtures/mcp-server.mjs'), 'literal;not-a-shell'],
    enabled: true,
  });
  const tools = await core.execute('mcp.tools', { id: server.id });
  expect(tools.tools[0].name).toBe('echo');
  const approval = await core.execute('mcp.request', {
    id: server.id,
    tool: 'echo',
    args: { message: 'hello' },
  });
  expect(core.require<any>('mcpApprovals', approval.id).status).toBe('pending');
  const output = await core.execute('mcp.decide', { id: approval.id, approved: true });
  const text = JSON.parse(output.content[0].text);
  expect(text).toMatchObject({ args: { message: 'hello' }, inheritedKey: false });
  expect(text.argv).toContain('literal;not-a-shell');
  await expect(core.execute('mcp.decide', { id: approval.id, approved: true })).rejects.toThrow(
    'already decided',
  );
  const other = await core.execute('mcp.request', { id: server.id, tool: 'echo', args: {} });
  await core.execute('mcp.decide', { id: other.id, approved: false });
  expect(core.require<any>('mcpApprovals', other.id).status).toBe('refused');
  expect(() =>
    new Auth(core, 'token').authorize(
      { id: 'admin', email: 'admin@example.test', role: 'admin', agentIds: [] },
      'mcp.save',
      {},
    ),
  ).toThrow('Only the owner');
});
it('caps MCP execution time and combined stdout/stderr without accepting shell strings', async () => {
  const server = {
    id: 'fixture',
    name: 'Fixture',
    executable: process.execPath,
    args: [resolve('tests/fixtures/mcp-server.mjs'), '--hang'],
    enabled: true,
  };
  await expect(mcpExchange(server, 'tools/list', {}, dir, 80)).rejects.toThrow('timed out');
  await expect(
    mcpExchange(
      { ...server, args: [resolve('tests/fixtures/mcp-server.mjs'), '--oversize'] },
      'tools/list',
      {},
      dir,
    ),
  ).rejects.toThrow('output limit');
  await expect(
    mcpExchange({ ...server, executable: 'node script; touch file' }, 'tools/list', {}, dir),
  ).rejects.toThrow('absolute');
});
