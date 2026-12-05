import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { taskPreview } from '../server/task-preview';
import type { Agent, Delivery } from '../shared/types';
let core: Core, directory: string, runtime: Runtime | undefined;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'ad-continuation-'));
  core = new Core(new Store(directory));
});
afterEach(async () => {
  runtime?.close();
  await runtime?.settle();
  runtime = undefined;
  core.store.close();
  rmSync(directory, { recursive: true, force: true });
});
async function until(check: () => boolean) {
  const end = Date.now() + 4000;
  while (!check() && Date.now() < end) await new Promise((resolve) => setTimeout(resolve, 10));
  expect(check()).toBe(true);
}
async function agent(fields = {}) {
  return core.execute('agent.create', {
    name: 'Continuation fixture',
    contextWindow: 1024,
    ...fields,
  });
}
async function seedHistory(a: Agent) {
  const request = {
    agentId: a.id,
    text: 'Earlier context '.repeat(150).trim(),
    clientMessageId: 'rotation-original',
  };
  const d: Delivery = await core.execute('message.send', request);
  core.delivery({ ...d, status: 'complete' });
  core.message({
    id: 'prior-answer',
    conversationId: a.id,
    agentId: a.id,
    text: 'Original answer',
    role: 'assistant',
    status: 'complete',
    pinned: true,
    createdAt: Date.now(),
    replyTo: d.id,
  });
  core.store.put('runnerSessions', {
    id: a.id + '-' + a.id,
    agentId: a.id,
    conversationId: a.id,
    sessionId: 'fixture-old-session',
  });
  return { request, d };
}
it('rotates an opted-in idle main chat atomically before enqueue, preserves original IDs in an owned thread, resets main native session and retains retry identity after reload', async () => {
  const a = await agent({ autoRotateContext: true });
  const { request, d } = await seedHistory(a);
  core.store.put('runnerEvents', {
    id: 'previous-plan',
    agentId: a.id,
    conversationId: a.id,
    deliveryId: d.id,
    event: { type: 'plan', steps: [{ text: 'Original plan', status: 'done' }] },
  });
  core.store.put('compactions', {
    id: 'compact-' + a.id,
    conversationId: a.id,
    text: 'Retained extractive summary',
  });
  const steps: string[] = [];
  core.events.on('mechanism', (step) => steps.push(step.stage));
  const next = await core.execute('message.send', {
    agentId: a.id,
    text: 'Fresh context',
    clientMessageId: 'rotation-next',
  });
  const archived = core.snapshot().threads[0];
  expect(archived).toMatchObject({ agentId: a.id, rotationSource: a.id, archived: false });
  expect(core.getMessage(d.id)).toMatchObject({ conversationId: archived.id, text: request.text });
  expect(core.getMessage('prior-answer')).toMatchObject({
    conversationId: archived.id,
    pinned: true,
    replyTo: d.id,
  });
  expect(core.getDelivery(d.id).conversationId).toBe(archived.id);
  expect(core.store.get<any>('runnerEvents', 'previous-plan')?.conversationId).toBe(archived.id);
  expect(core.store.get('compactions', 'compact-' + a.id)).toBeUndefined();
  expect(core.store.get<any>('compactions', 'compact-' + archived.id)?.text).toBe(
    'Retained extractive summary',
  );
  expect(
    core
      .snapshot()
      .messages.filter((m) => m.conversationId === a.id)
      .map((m) => m.text),
  ).toEqual(['Fresh context']);
  expect(core.store.get('runnerSessions', a.id + '-' + a.id)).toBeUndefined();
  expect(core.store.get<any>('runnerSessions', a.id + '-' + archived.id)?.sessionId).toBe(
    'fixture-old-session',
  );
  expect(steps.indexOf('context.rotated')).toBeLessThan(steps.lastIndexOf('delivery.persisted'));
  core.store.close();
  core = new Core(new Store(directory));
  expect((await core.execute('message.send', request)).id).toBe(d.id);
  expect(core.snapshot().threads).toHaveLength(1);
  expect(core.getDelivery(next.id).conversationId).toBe(a.id);
  await expect(core.execute('message.send', { ...request, text: 'Changed retry' })).rejects.toThrow(
    'already used',
  );
  const other = await agent();
  await expect(
    core.execute('message.send', { ...request, agentId: other.id, conversationId: archived.id }),
  ).rejects.toThrow('does not belong');
});
it('keeps rotation off by default, defers behind queued/held/running work, and does not rotate explicit thread conversations', async () => {
  const a = await agent();
  await seedHistory(a);
  const queued = await core.execute('message.send', {
    agentId: a.id,
    text: 'No rotation by default',
    clientMessageId: 'rotation-off',
  });
  expect(core.snapshot().threads).toHaveLength(0);
  await core.execute('agent.update', { id: a.id, autoRotateContext: true });
  for (const status of ['queued', 'held', 'running'] as const) {
    core.delivery({ ...queued, status });
    const d = await core.execute('message.send', {
      agentId: a.id,
      text: 'Wait for existing work',
      clientMessageId: 'rotation-' + status,
    });
    expect(core.snapshot().threads).toHaveLength(0);
    core.delivery({ ...d, status: 'complete' });
  }
  core.delivery({ ...queued, status: 'complete' });
  const reply = await core.execute('message.send', {
    agentId: a.id,
    text: 'Continue this exact reply context',
    replyTo: 'prior-answer',
    clientMessageId: 'rotation-reply',
  });
  expect(core.snapshot().threads).toHaveLength(0);
  core.delivery({ ...reply, status: 'complete' });
  core.store.put('steering', {
    id: 'retained-steer',
    agentId: a.id,
    conversationId: a.id,
    text: 'Keep this next-turn instruction',
  });
  const steered = await core.execute('message.send', {
    agentId: a.id,
    text: 'Honor pending steering',
    clientMessageId: 'rotation-steering',
  });
  expect(core.snapshot().threads).toHaveLength(0);
  core.delivery({ ...steered, status: 'complete' });
  const t = await core.execute('thread.create', { agentId: a.id, name: 'Explicit thread' });
  await core.execute('message.send', {
    agentId: a.id,
    conversationId: t.id,
    text: 'Separate task',
    clientMessageId: 'rotation-thread',
  });
  expect(core.snapshot().threads).toHaveLength(1);
});
it('does not rotate short histories and rolls the entire enqueue back at the thread cap', async () => {
  const a = await agent({ autoRotateContext: true });
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: 'short',
    clientMessageId: 'rotation-short',
  });
  core.delivery({ ...d, status: 'complete' });
  expect(core.snapshot().threads).toHaveLength(0);
  await seedHistory(a);
  for (let i = 0; i < 50; i++)
    await core.execute('thread.create', { agentId: a.id, name: 'Retained ' + i });
  const count = core.snapshot().messages.length;
  await expect(
    core.execute('message.send', {
      agentId: a.id,
      text: 'Must retain originals',
      clientMessageId: 'rotation-cap',
    }),
  ).rejects.toThrow('50 open threads');
  expect(core.snapshot().messages).toHaveLength(count);
  expect(
    core.snapshot().messages.some((m) => m.conversationId === a.id && m.id === 'prior-answer'),
  ).toBe(true);
});
it('persists long-task preview before any execution, survives restart, rejects stale approvals and cannot be bypassed by release, steering or a preference change', async () => {
  const a = await agent({ previewTasks: true, busyMode: 'steer' });
  const text = 'Review this bounded fixture task carefully. '.repeat(8).trim();
  const request = { agentId: a.id, text, clientMessageId: 'preview-one' };
  const d = await core.execute('message.send', request);
  expect(d).toMatchObject({
    status: 'held',
    preview: { status: 'pending', fingerprint: taskPreview(text).fingerprint },
  });
  expect((await core.execute('message.send', request)).id).toBe(d.id);
  core.store.close();
  core = new Core(new Store(directory));
  runtime = new Runtime(core);
  let calls = 0;
  // The stub is reached only for the explicitly registered fixture provider.
  core.store.put('providers', {
    id: 'preview-fixture',
    kind: 'openai',
    models: ['one'],
    enabled: true,
  });
  await core.execute('agent.update', {
    id: a.id,
    provider: 'preview-fixture',
    model: 'one',
    previewTasks: false,
  });
  runtime.external = async (_a, _d, delta) => {
    calls++;
    delta('Approved fixture result');
  };
  await core.execute('queue.update', { id: d.id, hold: false });
  expect(core.getDelivery(d.id).status).toBe('held');
  expect(await core.onSteer?.(core.getDelivery(d.id))).toBe(false);
  expect(calls).toBe(0);
  const edited = await core.execute('queue.update', {
    id: d.id,
    text: text + ' Edited.',
    hold: false,
  });
  expect(edited.status).toBe('held');
  await expect(
    core.execute('queue.update', { id: d.id, approvePreview: d.preview.revision }),
  ).rejects.toThrow('changed');
  expect(calls).toBe(0);
  const reverted = await core.execute('queue.update', { id: d.id, text });
  await expect(
    core.execute('queue.update', { id: d.id, approvePreview: d.preview.revision }),
  ).rejects.toThrow('changed');
  expect(reverted.preview.revision).not.toBe(d.preview.revision);
  await core.execute('queue.update', { id: d.id, approvePreview: reverted.preview.revision });
  await until(() => core.getDelivery(d.id).status === 'complete');
  expect(calls).toBe(1);
  expect(core.getDelivery(d.id).preview?.status).toBe('approved');
  await expect(
    core.execute('queue.update', { id: d.id, approvePreview: edited.preview.revision }),
  ).rejects.toThrow('Only queued');
  expect(calls).toBe(1);
});
it('invalidates approved queued previews on edits, supports no-call cancellation, and excludes short, channel, routine and teammate work from the direct-task preview policy', async () => {
  const a = await agent({ previewTasks: true });
  const long = 'Explain the proposed changes and their verification. '.repeat(8).trim();
  const send = (clientMessageId: string, extra = {}) =>
    core.execute('message.send', { agentId: a.id, text: long, clientMessageId, ...extra });
  const d = await send('preview-edit');
  await core.execute('queue.update', { id: d.id, approvePreview: d.preview.revision });
  const edited = await core.execute('queue.update', {
    id: d.id,
    text: 'Short revised task',
    hold: false,
  });
  expect(edited).toMatchObject({ status: 'held', preview: { status: 'pending' } });
  await core.execute('queue.delete', { id: d.id });
  expect(core.snapshot().deliveries).toHaveLength(0);
  expect((await send('preview-short', { text: 'Short direct task' })).preview).toBeUndefined();
  expect(
    core.enqueue({
      agentId: a.id,
      text: long,
      clientMessageId: 'preview-routine',
      routineId: 'routine-fixture',
    }).preview,
  ).toBeUndefined();
  const teammate = await agent();
  expect(
    core.enqueue({
      agentId: a.id,
      text: long,
      clientMessageId: 'preview-teammate',
      sender: teammate.id,
    }).preview,
  ).toBeUndefined();
  const channel = await core.execute('channel.save', {
    name: 'Fixture',
    agentIds: [a.id],
    leadId: a.id,
  });
  expect((await send('preview-channel', { conversationId: channel.id })).preview).toBeUndefined();
});
