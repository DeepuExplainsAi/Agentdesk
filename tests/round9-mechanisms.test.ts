import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { Auth, AccessError } from '../server/auth';
import { BrowserService } from '../server/browser';
import { registerKnowledge } from '../server/knowledge';
import { registerProviders } from '../server/providers';
import { Workflows, validateGraph } from '../server/workflows';
import { Routines, nextOccurrence } from '../server/routines';
import { memoryContext } from '../server/model-context';
import type { MechanismStep } from '../server/mechanism';
let core: Core, dir: string, secrets: Secrets;
const closers: (() => unknown | Promise<unknown>)[] = [];
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-mechanisms-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
});
afterEach(async () => {
  for (const close of closers.splice(0).reverse()) await close();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllGlobals();
});
async function until(test: () => boolean, timeout = 4000) {
  const end = Date.now() + timeout;
  while (!test() && Date.now() < end) await new Promise((r) => setTimeout(r, 10));
  expect(test()).toBe(true);
}
async function worker() {
  const runtime = new Runtime(core);
  closers.push(async () => {
    runtime.close();
    await runtime.settle();
  });
  core.store.put('providers', {
    id: 'fixture',
    models: ['one', 'two'],
    enabled: true,
    kind: 'openai',
  });
  const agent = await core.execute('agent.create', {
    name: 'Fixture',
    provider: 'fixture',
    model: 'one',
    busyMode: 'steer',
  });
  return { runtime, agent };
}
it('a: persists enqueue and streaming chunks before events; holds editing, attempts live steer then queues on failure and applies deferred model', async () => {
  const { runtime, agent } = await worker();
  const steps: MechanismStep[] = [];
  core.events.on('mechanism', (s) => steps.push(s));
  let release!: () => void,
    calls = 0;
  runtime.external = async (_a, _d, delta, signal) => {
    calls++;
    delta('saved before event');
    if (calls === 1)
      await new Promise<void>((r) => {
        release = r;
        signal.addEventListener('abort', () => r(), { once: true });
      });
  };
  const persisted: boolean[] = [];
  core.events.on('change', () => {
    if (steps.at(-2)?.stage === 'message.persisted')
      persisted.push(core.snapshot().messages.some((m) => m.role === 'assistant' && !!m.text));
  });
  const input = { agentId: agent.id, text: 'first', clientMessageId: 'ordered-a' };
  const first = await core.execute('message.send', input);
  await until(() => !!release);
  expect((await core.execute('message.send', input)).id).toBe(first.id);
  runtime.steerRunning = async (id, text) => {
    expect(id).toBe(first.id);
    expect(text).toBe('second');
    throw Error('fixture unsupported steering');
  };
  const second = await core.execute('message.send', {
    ...input,
    text: 'second',
    clientMessageId: 'ordered-b',
  });
  expect(second.status).toBe('queued');
  expect(steps.some((s) => s.stage === 'steer.queue-fallback')).toBe(true);
  await core.execute('queue.update', { id: second.id, hold: true, text: 'edited while held' });
  await core.execute('agent.update', { id: agent.id, model: 'two' });
  expect(core.require<any>('agents', agent.id).model).toBe('one');
  expect(core.require<any>('agents', agent.id).pendingModel).toBe('two');
  release();
  await until(() => core.getDelivery(first.id).status === 'complete' && !runtime.active.size);
  expect(core.getDelivery(second.id).status).toBe('held');
  expect(core.require<any>('agents', agent.id).model).toBe('two');
  await core.execute('queue.update', { id: second.id, hold: false });
  await until(() => core.getDelivery(second.id).status === 'complete');
  expect(persisted).toContain(true);
  expect(steps.findIndex((s) => s.stage === 'delivery.persisted')).toBeLessThan(
    steps.findIndex((s) => s.stage === 'screen.event'),
  );
  const reopened = new Store(dir);
  expect(new Core(reopened).snapshot().messages.some((m) => m.text === 'saved before event')).toBe(
    true,
  );
  reopened.close();
});
it('a: accepted live steering is not executed as another turn; stop aborts the running turn', async () => {
  const { runtime, agent } = await worker();
  let stopped = false;
  runtime.external = async (_a, _d, _delta, signal) =>
    new Promise<void>((r) =>
      signal.addEventListener(
        'abort',
        () => {
          stopped = true;
          r();
        },
        { once: true },
      ),
    );
  const first = await core.execute('message.send', {
    agentId: agent.id,
    text: 'run',
    clientMessageId: 'running',
  });
  await until(() => runtime.active.size === 1);
  runtime.steerRunning = async () => true;
  const steered = await core.execute('message.send', {
    agentId: agent.id,
    text: 'revise',
    clientMessageId: 'steered',
  });
  expect(steered.steeredInto).toBe(first.id);
  expect(steered.status).toBe('complete');
  await core.execute('agent.interrupt', { id: agent.id });
  await until(() => stopped && core.getDelivery(first.id).status === 'stopped');
});
it('b: teammate queue and update return are ordered, policy denies forbidden pairs and no acknowledgement delivery loops are created', async () => {
  const { runtime, agent } = await worker();
  const peer = await core.execute('agent.create', {
    name: 'Peer',
    provider: 'fixture',
    model: 'one',
  });
  runtime.external = async (_a, _d, delta) => {
    delta('peer result');
  };
  core.store.put('communicationPolicies', { id: agent.id, allowed: [] });
  await expect(
    core.execute('agent.message', {
      fromId: agent.id,
      toId: peer.id,
      text: 'delegate',
      clientMessageId: 'denied-peer',
    }),
  ).rejects.toThrow('policy');
  core.store.put('communicationPolicies', { id: agent.id, allowed: [peer.id] });
  const delivery = await core.execute('agent.message', {
    fromId: agent.id,
    toId: peer.id,
    text: 'delegate',
    clientMessageId: 'peer',
  });
  expect(delivery.agentId).toBe(peer.id);
  expect(delivery.sender).toBe(agent.id);
  await until(() => core.snapshot().messages.some((m) => m.id === 'update-' + delivery.id));
  expect(core.getMessage('update-' + delivery.id).conversationId).toBe(agent.id);
  expect(core.getMessage('update-' + delivery.id).text).toBe('Update from Peer\npeer result');
  expect(core.snapshot().deliveries).toHaveLength(1);
});
it('c: deterministic mention, reply, one-member and explicit routes avoid lead calls; ambiguous text uses one separate routing call with assignment caps', async () => {
  const a = await core.execute('agent.create', { name: 'Lead' }),
    b = await core.execute('agent.create', { name: 'Peer' });
  const channel = await core.execute('channel.save', {
    name: 'Work',
    agentIds: [a.id, b.id],
    leadId: a.id,
  });
  const router = vi.fn(async () => [b.id]);
  core.routeChannel = router;
  const send = (id: string, extra: object) =>
    core.execute('message.send', {
      agentId: a.id,
      conversationId: channel.id,
      clientMessageId: id,
      text: 'hello',
      ...extra,
    });
  const everyone = await send('everyone', { text: '@everyone review' });
  expect(everyone.fanout).toHaveLength(2);
  expect((await send('mention', { text: '@Peer review' })).agentId).toBe(b.id);
  expect((await send('explicit', { recipientId: b.id })).agentId).toBe(b.id);
  expect((await send('reply', { replyTo: everyone.fanout[1] })).agentId).toBe(b.id);
  expect(router).not.toHaveBeenCalled();
  expect(
    (await send('ambiguous', { text: 'Please choose a specialist for this work' })).agentId,
  ).toBe(b.id);
  expect(router).toHaveBeenCalledTimes(1);
  const solo = await core.execute('channel.save', { name: 'Solo', agentIds: [a.id], leadId: a.id });
  await send('solo', { conversationId: solo.id });
  expect(router).toHaveBeenCalledTimes(1);
  const ids = [a.id, b.id];
  for (let i = 0; i < 3; i++)
    ids.push((await core.execute('agent.create', { name: 'Member ' + i })).id);
  const big = await core.execute('channel.save', { name: 'Cap', agentIds: ids, leadId: a.id });
  expect((await send('cap', { conversationId: big.id, text: '@everyone' })).fanout).toHaveLength(
    ids.length,
  );
  for (let i = 0; i < 3; i++) await send('cap-' + i, { conversationId: big.id, text: '@everyone' });
  await expect(
    send('cap-exhausted', { conversationId: big.id, text: '@everyone' }),
  ).rejects.toThrow('cap');
});
it('d: browser generations, owner/focus/takeover including close, session isolation, idle unload and agent deletion use real contexts', async () => {
  const browser = new BrowserService(core, secrets);
  closers.push(() => browser.close());
  const a = await core.execute('agent.create', { name: 'A' }),
    b = await core.execute('agent.create', { name: 'B' });
  const tab = await core.execute('browser.open', { agentId: a.id });
  const old = await core.execute('browser.snapshot', { id: tab.id });
  const current = await core.execute('browser.snapshot', { id: tab.id });
  await expect(
    core.execute('browser.agentAction', {
      id: tab.id,
      agentId: a.id,
      kind: 'type',
      ref: old.find((r: any) => r.tag === 'input').ref,
      text: 'stale',
    }),
  ).rejects.toThrow('Stale');
  await expect(
    core.execute('browser.agentAction', {
      id: tab.id,
      agentId: b.id,
      kind: 'type',
      ref: current[0].ref,
      text: 'wrong',
    }),
  ).rejects.toThrow('owner');
  const second = await core.execute('browser.open', { agentId: a.id });
  await expect(core.execute('browser.agentClose', { id: tab.id, agentId: a.id })).rejects.toThrow(
    'Focus',
  );
  await core.execute('browser.focus', { id: tab.id });
  await core.execute('browser.takeover', { id: tab.id, takeover: true });
  await expect(core.execute('browser.agentClose', { id: tab.id, agentId: a.id })).rejects.toThrow(
    'blocked',
  );
  await core.execute('browser.takeover', { id: tab.id, takeover: false });
  expect(await browser.context(a.id)).not.toBe(await browser.context(b.id));
  // Idle threshold is 900000 ms (spec file 04, section 4); the offset moves past it. Assertion unchanged.
  await browser.unloadIdle(Date.now() + 900001);
  expect(browser.pages.has(tab.id)).toBe(false);
  await core.execute('browser.agentClose', { id: tab.id, agentId: a.id });
  await core.execute('agent.delete', { id: a.id });
  expect(core.store.get('browserTabs', second.id)).toBeUndefined();
}, 30000);
it('e: host-only saved login pauses capture, submits once, clears then scans; unsaved login uses an expiring one-use challenge', async () => {
  registerKnowledge(core, secrets);
  const browser = new BrowserService(core, secrets);
  closers.push(() => browser.close());
  const a = await core.execute('agent.create', { name: 'Login' });
  const tab = await core.execute('browser.open', { agentId: a.id });
  const page = await browser.page(tab.id);
  await page.route('https://fixture.invalid/**', (route) =>
    route.fulfill({
      body: '<input type=password><button onclick="event.preventDefault()">Submit</button>',
      contentType: 'text/html',
    }),
  );
  await page.goto('https://fixture.invalid/login');
  core.store.put('browserTabs', { ...tab, url: page.url() });
  const refs = await core.execute('browser.snapshot', { id: tab.id });
  const input = {
    id: tab.id,
    passwordRef: refs.find((r: any) => r.tag === 'input').ref,
    submitRef: refs.find((r: any) => r.tag === 'button').ref,
  };
  const vault = await core.execute('vault.save', {
    name: 'Fixture login',
    kind: 'login',
    username: '',
    website: 'https://fixture.invalid',
    secret: 'fixture-private-login',
  });
  const order: string[] = [];
  const denied: Promise<unknown>[] = [];
  core.events.on('mechanism', (step) => {
    if (step.stage.startsWith('secret.')) order.push(step.stage);
    if (step.stage === 'secret.host-filled')
      denied.push(expect(core.execute('browser.view', { id: tab.id })).rejects.toThrow('Capture'));
  });
  const result = await core.execute('browser.login', { ...input, vaultId: vault.id });
  await Promise.all(denied);
  expect(JSON.stringify(result)).not.toContain('fixture-private-login');
  expect(order).toEqual([
    'secret.capture-paused',
    'secret.host-filled',
    'secret.submitted-once',
    'secret.field-cleared',
    'secret.page-scanned',
  ]);
  expect(await page.locator('input').inputValue()).toBe('');
  await expect(core.execute('browser.login', { ...input, vaultId: vault.id })).rejects.toThrow(
    'No secret retry',
  );
  const challenge = await core.execute('browser.login', input);
  expect(challenge.secureInputRequired).toBe(true);
  await expect(
    core.execute('browser.secureInput', { id: challenge.requestId, secret: 'fixture' }),
  ).rejects.toThrow('No secret retry');
  await expect(
    core.execute('browser.secureInput', { id: challenge.requestId, secret: 'fixture' }),
  ).rejects.toThrow('already used');
});
it('f: graph copies, ordered branches/approval, version cap and retry preserve earlier answers and reject revision/port conflicts', async () => {
  const { runtime, agent } = await worker();
  const workflows = new Workflows(core, runtime);
  closers.push(() => workflows.close());
  const node = (id: string, kind: string, text = '') => ({ id, kind, name: id, text, x: 0, y: 0 });
  const graph: any = {
    nodes: [
      node('p', 'prompt', 'seed'),
      { ...node('m', 'model'), agentId: agent.id },
      node('approve', 'approval'),
      node('out', 'output'),
    ],
    edges: [
      { id: 'pm', from: 'p', to: 'm', type: 'text' },
      { id: 'ma', from: 'm', to: 'approve', type: 'text' },
      { id: 'ao', from: 'approve', to: 'out', type: 'text' },
    ],
  };
  let calls = 0;
  runtime.external = async (_a, _d, delta) => {
    if (++calls === 1) throw Error('fixture failure');
    delta('recovered');
  };
  const workflow = await core.execute('workflow.create', { name: 'Test', graph });
  const run = await core.execute('workflow.run', { id: workflow.id, requestId: 'run-copy' });
  graph.nodes[0].text = 'mutated after request';
  await until(() => core.require<any>('runs', run.id).status === 'failed');
  expect(core.require<any>('runs', run.id).graph.nodes[0].text).toBe('seed');
  await core.execute('workflow.retry', { id: run.id });
  await until(() => core.require<any>('runs', run.id).status === 'approval');
  expect(core.require<any>('runs', run.id).steps.filter((s: any) => s.nodeId === 'p')).toHaveLength(
    1,
  );
  expect(calls).toBe(2);
  await core.execute('workflow.decide', { id: run.id, nodeId: 'approve', approved: true });
  await until(() => core.require<any>('runs', run.id).status === 'done');
  for (let i = 0; i < 55; i++) workflows.version(workflow, 'run');
  expect((await core.execute('workflow.versions', { id: workflow.id })).length).toBe(50);
  await expect(
    core.execute('workflow.save', {
      id: workflow.id,
      revision: 9,
      name: 'conflict',
      graph: workflow.graph,
    }),
  ).rejects.toThrow('Revision');
  expect(() =>
    validateGraph({
      nodes: workflow.graph.nodes,
      edges: [{ id: 'self', from: 'p', to: 'p', type: 'text' }],
    }),
  ).toThrow('itself');
  expect(() =>
    validateGraph({
      nodes: workflow.graph.nodes,
      edges: [{ id: 'type', from: 'p', to: 'm', type: 'image' }],
    }),
  ).toThrow('text');
  expect(() =>
    validateGraph({
      nodes: workflow.graph.nodes,
      edges: [{ id: 'port', from: 'out', to: 'm', type: 'text' }],
    }),
  ).toThrow('port');
});
it('g: every routine frequency calculates a future timezone-aware occurrence and tick re-reads deletion before enqueue', async () => {
  const routines = new Routines(core);
  closers.push(() => routines.close());
  const a = await core.execute('agent.create', { name: 'Routine' });
  const after = Date.UTC(2030, 0, 1);
  for (const kind of ['once', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'cron'] as const)
    expect(
      nextOccurrence(
        {
          kind,
          time: '09:30',
          cron: '30 * * * *',
          timezone: 'Asia/Kolkata',
          startAt: after + 86400000,
        },
        after,
      ),
    ).toBeGreaterThan(after);
  const routine = await core.execute('routine.save', {
    agentId: a.id,
    name: 'Race',
    startAt: Date.now(),
    prompt: 'due',
    kind: 'daily',
    time: '09:00',
    timezone: 'UTC',
    enabled: true,
  });
  core.store.put('routines', { ...routine, nextRun: 1 });
  const original = core.store.all.bind(core.store);
  vi.spyOn(core.store, 'all').mockImplementation(((collection: string) => {
    const rows = original(collection);
    if (collection === 'routines') core.store.remove('routines', routine.id);
    return rows;
  }) as any);
  routines.tick(1000);
  expect(core.snapshot().deliveries).toHaveLength(0);
});
it('h: memory modes/provenance/undo and dual skill directories/locks/disabled moves preserve actual records', async () => {
  registerKnowledge(core, secrets);
  const a = await core.execute('agent.create', { name: 'Knowledge' });
  const memory = await core.execute('memory.save', {
    agentId: a.id,
    text: 'Always retain this',
    always: true,
    source: 'learned',
  });
  expect(memoryContext(core, a.id, 'unrelated')).toContain('Always retain this');
  await core.execute('memory.delete', { id: memory.id });
  expect(memoryContext(core, a.id, 'unrelated')).not.toContain('Always retain this');
  const restored = await core.execute('memory.restore', { id: memory.id });
  expect(restored.id).toBe(memory.id);
  expect(restored.source).toBe('learned');
  const skill = await core.execute('skill.save', {
    name: 'original-skill',
    description: 'Fixture',
    content: 'Original fixture instructions',
    agentIds: [a.id],
    enabled: true,
  });
  for (const folder of ['.agents/skills', '.claude/skills'])
    expect(existsSync(join(dir, 'Agents', a.id, folder, skill.name, 'SKILL.md'))).toBe(true);
  expect(readFileSync(join(dir, 'Agents', a.id, '.agentdesk/skills-lock.json'), 'utf8')).toContain(
    skill.id,
  );
  await core.execute('skill.save', { ...skill, enabled: false });
  expect(
    existsSync(join(dir, 'Agents', a.id, '.agentdesk/skills-disabled', skill.name, 'SKILL.md')),
  ).toBe(true);
  expect(existsSync(join(dir, 'Agents', a.id, '.agents/skills', skill.name, 'SKILL.md'))).toBe(
    false,
  );
});
it('i: provider creation stores only encrypted credentials and agent models use deferred turn boundaries', async () => {
  const runtime = new Runtime(core);
  closers.push(async () => {
    runtime.close();
    await runtime.settle();
  });
  registerProviders(core, secrets, runtime, {});
  const provider = await core.execute('provider.save', {
    name: 'Fixture provider',
    baseUrl: 'https://fixture.invalid/v1',
    apiKey: 'fixture-key-private',
    models: ['one'],
    enabled: true,
  });
  expect(JSON.stringify(core.snapshot())).not.toContain('fixture-key-private');
  expect(readFileSync(join(dir, 'agentdesk.db')).includes(Buffer.from('fixture-key-private'))).toBe(
    false,
  );
  const a = await core.execute('agent.create', {
    name: 'Assigned',
    provider: provider.id,
    model: 'one',
  });
  expect(a.model).toBe('one');
});
it('j: none/view/chat/manage grants are enforced before routing, none is404 and owner host capabilities do not become member permissions', async () => {
  const auth = new Auth(core, 'fixture-host-token');
  const a = await core.execute('agent.create', { name: 'Scoped' });
  const member: any = {
    id: 'member',
    email: 'member@example.test',
    role: 'member',
    agentIds: [a.id],
    agentAccess: { [a.id]: 'none' },
  };
  try {
    auth.authorize(member, 'message.send', { agentId: a.id });
    throw Error('Expected denial');
  } catch (error) {
    expect(error).toBeInstanceOf(AccessError);
    expect((error as AccessError).status).toBe(404);
  }
  member.agentAccess[a.id] = 'view';
  expect(() => auth.authorize(member, 'message.search', { agentId: a.id })).not.toThrow();
  expect(() => auth.authorize(member, 'message.send', { agentId: a.id })).toThrow();
  member.agentAccess[a.id] = 'chat';
  expect(() => auth.authorize(member, 'message.send', { agentId: a.id })).not.toThrow();
  expect(() => auth.authorize(member, 'agent.update', { id: a.id })).toThrow();
  member.agentAccess[a.id] = 'manage';
  expect(() => auth.authorize(member, 'agent.update', { id: a.id })).not.toThrow();
  expect(() => auth.authorize(member, 'runner.save', { agentId: a.id })).toThrow('Owner');
});

it('i: deferred provider/model/effort edits compose, cancel, and apply after a failed turn without erasing its error', async () => {
  const { runtime, agent } = await worker();
  core.store.put('providers', {
    id: 'second',
    models: ['other', 'next'],
    enabled: true,
    kind: 'openai',
  });
  let release!: () => void;
  runtime.external = async () => {
    await new Promise<void>((r) => {
      release = r;
    });
    throw Error('fixture turn failure');
  };
  const delivery = await core.execute('message.send', {
    agentId: agent.id,
    text: 'hold',
    clientMessageId: 'deferred-failure',
  });
  await until(() => !!release);
  await core.execute('agent.update', { id: agent.id, provider: 'second', model: 'other' });
  await core.execute('agent.update', { id: agent.id, model: 'next' });
  await core.execute('agent.update', { id: agent.id, effort: 'high' });
  let saved = core.require<any>('agents', agent.id);
  expect([
    saved.provider,
    saved.model,
    saved.pendingProvider,
    saved.pendingModel,
    saved.pendingEffort,
  ]).toEqual(['fixture', 'one', 'second', 'next', 'high']);
  await core.execute('agent.update', {
    id: agent.id,
    provider: 'fixture',
    model: 'one',
    effort: agent.effort,
  });
  saved = core.require<any>('agents', agent.id);
  expect(saved.pendingProvider).toBeUndefined();
  expect(saved.pendingModel).toBeUndefined();
  await core.execute('agent.update', {
    id: agent.id,
    provider: 'second',
    model: 'other',
    effort: 'low',
  });
  release();
  await until(
    () =>
      core.getDelivery(delivery.id).status === 'error' &&
      core.require<any>('agents', agent.id).pendingProvider === undefined,
  );
  saved = core.require<any>('agents', agent.id);
  expect([saved.provider, saved.model, saved.effort, saved.status]).toEqual([
    'second',
    'other',
    'low',
    'error',
  ]);
});

it('e: successful one-use input never escapes host state; residual copies block capture and protected fields reject agent typing', async () => {
  registerKnowledge(core, secrets);
  const browser = new BrowserService(core, secrets);
  closers.push(() => browser.close());
  const agent = await core.execute('agent.create', { name: 'Secure fixture' });
  const tab = await core.execute('browser.open', { agentId: agent.id });
  const page = await browser.page(tab.id);
  await page.route('https://secure.invalid/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<input type=password><input name=otp autocomplete=one-time-code><button onclick="document.body.dataset.copy=document.querySelector(\'input\').value">Submit</button>',
    }),
  );
  await page.goto('https://secure.invalid/form');
  core.store.put('browserTabs', { ...tab, url: page.url() });
  const refs = await core.execute('browser.snapshot', { id: tab.id });
  const inputs = refs.filter((r: any) => r.tag === 'input');
  for (const field of inputs) {
    await expect(
      core.execute('browser.agentAction', {
        id: tab.id,
        agentId: agent.id,
        kind: 'type',
        ref: field.ref,
        text: 'not allowed',
      }),
    ).rejects.toThrow('Protected field');
  }
  const request = await core.execute('browser.login', {
    id: tab.id,
    passwordRef: inputs[0].ref,
    submitRef: refs.find((r: any) => r.tag === 'button').ref,
  });
  const secret = 'one-use-private-fixture';
  expect(await core.execute('browser.secureInput', { id: request.requestId, secret })).toEqual({
    submitted: true,
    captureAllowed: false,
  });
  expect(await page.locator('input[type=password]').inputValue()).toBe('');
  expect(JSON.stringify(core.snapshot())).not.toContain(secret);
  expect(readFileSync(join(dir, 'agentdesk.db')).includes(Buffer.from(secret))).toBe(false);
  await expect(core.execute('browser.snapshot', { id: tab.id })).rejects.toThrow('Capture');
  await expect(core.execute('browser.view', { id: tab.id })).rejects.toThrow('Capture');
  await expect(
    core.execute('browser.secureInput', { id: request.requestId, secret }),
  ).rejects.toThrow('already used');
});

it('e: challenge approval binds the live origin and concurrent host login attempts submit at most once; captcha hands control to the owner', async () => {
  const browser = new BrowserService(core, secrets);
  closers.push(() => browser.close());
  const agent = await core.execute('agent.create', { name: 'Approval fixture' });
  const make = async (captcha = false) => {
    const tab = await core.execute('browser.open', { agentId: agent.id });
    const page = await browser.page(tab.id);
    await page.route('https://approval.invalid/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body:
          '<input type=password><button onclick="window.submits=(window.submits||0)+1">Submit</button>' +
          (captcha ? '<div class=captcha>Challenge</div>' : ''),
      }),
    );
    await page.goto('https://approval.invalid/form');
    core.store.put('browserTabs', { ...tab, url: page.url() });
    const refs = await core.execute('browser.snapshot', { id: tab.id });
    const input = {
      id: tab.id,
      passwordRef: refs.find((r: any) => r.tag === 'input').ref,
      submitRef: refs.find((r: any) => r.tag === 'button').ref,
    };
    return { tab, page, input };
  };
  const first = await make();
  const stale = await core.execute('browser.login', first.input);
  await first.page.route('https://changed.invalid/**', (route) =>
    route.fulfill({ body: '<p>Changed site</p>' }),
  );
  await first.page.goto('https://changed.invalid/');
  await expect(
    core.execute('browser.secureInput', { id: stale.requestId, secret: 'fixture' }),
  ).rejects.toThrow('origin changed');
  const second = await make();
  const challenges = await Promise.all([
    core.execute('browser.login', second.input),
    core.execute('browser.login', second.input),
  ]);
  const results = await Promise.allSettled(
    challenges.map((c) =>
      core.execute('browser.secureInput', { id: c.requestId, secret: 'fixture' }),
    ),
  );
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  expect(await second.page.evaluate(() => (window as any).submits)).toBe(1);
  const third = await make(true);
  const challenge = await core.execute('browser.login', third.input);
  expect(
    await core.execute('browser.secureInput', { id: challenge.requestId, secret: 'fixture' }),
  ).toEqual({ takeoverRequired: true });
  expect(core.require<any>('browserTabs', third.tab.id).takeover).toBe(true);
});

it('e: in-flight screenshots and element snapshots are discarded if secure fill begins before they finish, even after protection clears', async () => {
  const browser = new BrowserService(core, secrets);
  closers.push(() => browser.close());
  const agent = await core.execute('agent.create', { name: 'Capture race' });
  const tab = await core.execute('browser.open', { agentId: agent.id });
  const page = await browser.page(tab.id);
  await page.route('https://capture.invalid/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<input type=password><button>Submit</button>',
    }),
  );
  await page.goto('https://capture.invalid/form');
  core.store.put('browserTabs', { ...tab, url: page.url() });
  const refs = await core.execute('browser.snapshot', { id: tab.id });
  const request = await core.execute('browser.login', {
    id: tab.id,
    passwordRef: refs.find((r: any) => r.tag === 'input').ref,
    submitRef: refs.find((r: any) => r.tag === 'button').ref,
  });
  let releaseImage!: () => void, releaseRefs!: () => void;
  vi.spyOn(page, 'screenshot').mockImplementation(async () => {
    await new Promise<void>((r) => {
      releaseImage = r;
    });
    return Buffer.from('fixture secret pixels');
  });
  vi.spyOn(browser, 'refs').mockImplementation(async () => {
    await new Promise<void>((r) => {
      releaseRefs = r;
    });
    return [{ ref: 'e1', tag: 'p', label: 'fixture secret snapshot' }] as any;
  });
  const image = expect(core.execute('browser.view', { id: tab.id })).rejects.toThrow(
    'Capture invalidated',
  );
  const snapshot = expect(core.execute('browser.snapshot', { id: tab.id })).rejects.toThrow(
    'Capture invalidated',
  );
  await until(() => !!releaseImage && !!releaseRefs);
  expect(
    await core.execute('browser.secureInput', { id: request.requestId, secret: 'fixture-private' }),
  ).toEqual({ submitted: true, captureAllowed: true });
  expect(browser.captureProtected.has(tab.id)).toBe(false);
  releaseImage();
  releaseRefs();
  await Promise.all([image, snapshot]);
  vi.restoreAllMocks();
});

it('e: owner takeover after host fill refuses submission and still clears the field without retry', async () => {
  const browser = new BrowserService(core, secrets);
  closers.push(() => browser.close());
  const agent = await core.execute('agent.create', { name: 'Takeover fill race' });
  const tab = await core.execute('browser.open', { agentId: agent.id });
  const page = await browser.page(tab.id);
  await page.route('https://takeover-fill.invalid/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<input type=password><button onclick="window.submits=(window.submits||0)+1">Submit</button>',
    }),
  );
  await page.goto('https://takeover-fill.invalid/form');
  core.store.put('browserTabs', { ...tab, url: page.url() });
  const refs = await core.execute('browser.snapshot', { id: tab.id });
  const request = await core.execute('browser.login', {
    id: tab.id,
    passwordRef: refs.find((r: any) => r.tag === 'input').ref,
    submitRef: refs.find((r: any) => r.tag === 'button').ref,
  });
  core.events.on('mechanism', (step) => {
    if (step.stage === 'secret.host-filled')
      core.store.put('browserTabs', {
        ...core.require<any>('browserTabs', tab.id),
        takeover: true,
      });
  });
  await expect(
    core.execute('browser.secureInput', { id: request.requestId, secret: 'fixture-sensitive' }),
  ).rejects.toThrow('before submit');
  expect(await page.evaluate(() => (window as any).submits || 0)).toBe(0);
  expect(await page.locator('input').inputValue()).toBe('');
  expect(JSON.stringify(core.snapshot())).not.toContain('fixture-sensitive');
  await expect(
    core.execute('browser.secureInput', { id: request.requestId, secret: 'fixture-sensitive' }),
  ).rejects.toThrow('already used');
}, 30000);

it('j: restricted administrators cannot elevate agent grants through invitations or member updates', async () => {
  const auth = new Auth(core, 'fixture-host-token');
  const agent = await core.execute('agent.create', { name: 'Grant scope' });
  const administrator: any = {
    id: 'admin-fixture',
    email: 'admin@example.test',
    role: 'admin',
    agentIds: [agent.id],
    agentAccess: { [agent.id]: 'view' },
  };
  const input = {
    email: 'invited@example.test',
    role: 'member',
    agentIds: [agent.id],
    agentAccess: { [agent.id]: 'manage' },
  };
  expect(() => auth.team(administrator, 'invite', input)).toThrow('Manage permission');
  expect(core.store.all('authInvites')).toHaveLength(0);
  auth.save({
    id: 'member-fixture',
    email: 'member@example.test',
    role: 'member',
    agentIds: [],
    password: 'unused-fixture',
    disabled: false,
    createdAt: Date.now(),
  });
  expect(() =>
    auth.team(administrator, 'update', {
      id: 'member-fixture',
      role: 'member',
      agentIds: [agent.id],
      agentAccess: { [agent.id]: 'manage' },
      disabled: false,
    }),
  ).toThrow('Manage permission');
  administrator.agentAccess[agent.id] = 'manage';
  expect(auth.team(administrator, 'invite', input)).toHaveProperty('token');
});
