import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';
import { WorkflowTriggers } from '../server/workflow-triggers';
import { matchTriggerEvent } from '../shared/workflow-event';
import type { Graph } from '../shared/types';

// Spec file 00, row 253 (Multi-Step Workflow Trigger & Graph Walker Service): email, chat and repository
// trigger kinds. Matching is pure; a matched event runs the workflow once per event id. Live watchers
// (mail server, chat service, repository host) are not part of this slice.

it('matches an event only for its trigger kind and the trigger filters', () => {
  const email = { kind: 'email', match: { sender: 'boss@example.com' } } as any;
  expect(matchTriggerEvent(email, { id: 'e1', kind: 'email', sender: 'boss@example.com' })).toBe(true);
  expect(matchTriggerEvent(email, { id: 'e2', kind: 'email', sender: 'other@example.com' })).toBe(false);
  expect(matchTriggerEvent(email, { id: 'e3', kind: 'chat', sender: 'boss@example.com' })).toBe(false);
  const repo = { kind: 'repository', match: { repository: 'acme/app', branch: 'main' } } as any;
  expect(matchTriggerEvent(repo, { id: 'r1', kind: 'repository', repository: 'acme/app', branch: 'main' })).toBe(true);
  expect(matchTriggerEvent(repo, { id: 'r2', kind: 'repository', repository: 'acme/app', branch: 'dev' })).toBe(false);
  const chat = { kind: 'chat', match: { channel: 'ops', sender: 'boss@example.com' } } as any;
  expect(matchTriggerEvent(chat, { id: 'c1', kind: 'chat', channel: 'ops', sender: 'boss@example.com' })).toBe(true);
  expect(matchTriggerEvent(chat, { id: 'c2', kind: 'chat', channel: 'random', sender: 'boss@example.com' })).toBe(false);
  expect(matchTriggerEvent({ kind: 'email' } as any, { id: 'x', kind: 'email' })).toBe(true);
});

let core: Core, runtime: Runtime, workflows: Workflows, triggers: WorkflowTriggers, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-event-trig-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  workflows = new Workflows(core, runtime);
  triggers = new WorkflowTriggers(core);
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

it('runs the workflow once per matched event id and refuses unmatched or disabled triggers', async () => {
  const w = await core.execute('workflow.create', { name: 'From email', graph: body });
  const t: any = await core.execute('workflow.trigger', {
    id: w.id,
    kind: 'email',
    enabled: true,
    match: { sender: 'boss@example.com' },
  });
  const first = await triggers.event(t.id, { id: 'msg-1', kind: 'email', sender: 'boss@example.com' });
  expect(first).not.toBeNull();
  const replay = await triggers.event(t.id, { id: 'msg-1', kind: 'email', sender: 'boss@example.com' });
  expect(replay?.id).toBe(first?.id);
  const unmatched = await triggers.event(t.id, { id: 'msg-2', kind: 'email', sender: 'other@example.com' });
  expect(unmatched).toBeNull();
  await core.execute('workflow.trigger', { id: w.id, kind: 'email', enabled: false, match: { sender: 'boss@example.com' } });
  await expect(
    triggers.event(t.id, { id: 'msg-3', kind: 'email', sender: 'boss@example.com' }),
  ).rejects.toThrow(/disabled/i);
});
