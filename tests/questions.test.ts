import { createServer } from 'node:http';
import { registerProviders } from '../server/providers';
import { Secrets } from '../server/secrets';
import { it, expect, vi } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { Runtime } from '../server/runtime';
import { Auth, type Identity } from '../server/auth';
import { executeAgentTool } from '../server/agent-tools';
const options = [
  { label: 'Plan', hint: 'Choose a useful next step' },
  { label: 'Research', hint: 'Compare sources' },
  { label: 'Review', hint: 'Improve a draft' },
];
function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/questions-'))));
}
it('persists one intro question per new agent without migrating existing agents into unsolicited questions', async () => {
  const core = workspace();
  try {
    const agent = await core.execute('agent.create', { name: 'Question teammate' });
    expect(core.snapshot().questions).toHaveLength(1);
    expect(core.snapshot().questions![0]).toMatchObject({ agentId: agent.id, status: 'pending' });
    const reopened = new Store(core.store.dir);
    try {
      const next = new Core(reopened);
      expect(next.snapshot().questions).toEqual(core.snapshot().questions);
    } finally {
      reopened.close();
    }
    await core.execute('agent.update', { id: agent.id, name: 'Renamed' });
    expect(core.snapshot().questions).toHaveLength(1);
  } finally {
    core.store.close();
  }
});
it('validates exclusive answers, preserves rejected state, and replays the same answer exactly once', async () => {
  const core = workspace();
  try {
    const agent = await core.execute('agent.create', { name: 'Answer teammate' });
    const q = core.snapshot().questions![0];
    for (const input of [
      { id: q.id },
      { id: q.id, text: ' ' },
      { id: q.id, option: 4 },
      { id: q.id, skip: true, text: 'both' },
      { id: q.id, option: 0, text: 'both' },
    ])
      await expect(core.execute('question.answer', input)).rejects.toThrow();
    expect(core.require('questions', q.id)).toMatchObject({ status: 'pending' });
    const answer = await core.execute('question.answer', { id: q.id, option: 1 });
    expect(answer).toMatchObject({ status: 'answered', answer: q.options[1].label });
    expect(await core.execute('question.answer', { id: q.id, option: 1 })).toEqual(answer);
    expect(core.snapshot().deliveries).toHaveLength(1);
    await expect(core.execute('question.answer', { id: q.id, text: 'different' })).rejects.toThrow(
      'already answered differently',
    );
    expect(core.snapshot().deliveries).toHaveLength(1);
  } finally {
    core.store.close();
  }
});
it('preserves a pending question and no partial answer when queue persistence fails, then recovers', async () => {
  const core = workspace();
  try {
    await core.execute('agent.create', { name: 'Recover' });
    const q = core.snapshot().questions![0];
    const original = core.store.put.bind(core.store);
    const fail = vi.spyOn(core.store, 'put').mockImplementation((collection, value) => {
      if (collection === 'questions' && value.id === q.id)
        throw new Error('Fixture storage unavailable');
      return original(collection, value);
    });
    await expect(
      core.execute('question.answer', { id: q.id, text: 'Custom task' }),
    ).rejects.toThrow('Fixture storage unavailable');
    expect(core.snapshot().deliveries).toHaveLength(0);
    expect(core.require('questions', q.id)).toMatchObject({ status: 'pending' });
    fail.mockRestore();
    await expect(
      core.execute('question.answer', { id: q.id, text: 'Custom task' }),
    ).resolves.toMatchObject({ status: 'answered', answer: 'Custom task' });
    expect(core.snapshot().deliveries).toHaveLength(1);
  } finally {
    core.store.close();
  }
});
it('pauses an actual agent tool turn, survives restart, and resumes once with the user answer', async () => {
  const core = workspace();
  let runtime = new Runtime(core);
  try {
    const provider = {
      id: 'question-fixture',
      name: 'Question fixture',
      kind: 'runner',
      enabled: true,
      models: ['fixture'],
    };
    core.store.put('providers', provider);
    const agent = await core.execute('agent.create', {
      name: 'Asker',
      provider: provider.id,
      model: 'fixture',
    });
    runtime.external = async (a, d) => {
      await executeAgentTool(
        core,
        a,
        d,
        'ask_user',
        { text: 'Which direction?', options },
        'ask-once',
      );
    };
    const delivery = await core.execute('message.send', {
      agentId: agent.id,
      text: 'Help me decide',
      clientMessageId: 'question-turn',
    });
    await vi.waitFor(() => expect(core.getDelivery(delivery.id).status).toBe('held'));
    const q = core.snapshot().questions!.find((q) => q.deliveryId === delivery.id)!;
    expect(q.status).toBe('pending');
    await expect(core.execute('queue.update', { id: delivery.id, hold: false })).rejects.toThrow(
      'pending question',
    );
    await expect(core.execute('queue.delete', { id: delivery.id })).rejects.toThrow(
      'pending question',
    );
    expect(core.snapshot().messages.some((m) => m.status === 'error')).toBe(false);
    runtime.close();
    await runtime.settle();
    runtime = new Runtime(core);
    runtime.external = async (_a, d, delta) => {
      expect(d.text).toBe('Research');
      delta('Continuing with research');
    };
    const answered = await core.execute('question.answer', { id: q.id, option: 1 });
    await vi.waitFor(() =>
      expect(core.getDelivery(answered.answerDeliveryId).status).toBe('complete'),
    );
    expect(core.getDelivery(delivery.id).status).toBe('complete');
    expect(core.snapshot().messages.some((m) => m.text === 'Continuing with research')).toBe(true);
    expect(await core.execute('question.answer', { id: q.id, option: 1 })).toEqual(answered);
  } finally {
    runtime.close();
    await runtime.settle();
    core.store.close();
  }
});
it('keeps channel answers with the asking peer rather than rerouting them to the lead', async () => {
  const core = workspace();
  try {
    const lead = await core.execute('agent.create', { name: 'Lead' }),
      peer = await core.execute('agent.create', { name: 'Peer' });
    const channel = await core.execute('channel.save', {
      name: 'Question channel',
      leadId: lead.id,
      agentIds: [lead.id, peer.id],
    });
    const q = core.askQuestion(
      { agentId: peer.id, conversationId: channel.id, text: 'Which direction?', options },
      'peer-question',
    );
    const answered = await core.execute('question.answer', { id: q.id, text: 'Please research' });
    expect(core.getDelivery(answered.answerDeliveryId).agentId).toBe(peer.id);
  } finally {
    core.store.close();
  }
});
it('scopes snapshots and answer authority, including restricted administrators and channel visibility', async () => {
  const core = workspace();
  try {
    const auth = new Auth(core, 'local-fixture');
    const visible = await core.execute('agent.create', { name: 'Visible' }),
      hidden = await core.execute('agent.create', { name: 'Hidden' });
    const q = core.snapshot().questions!.find((q) => q.agentId === visible.id)!;
    const actor: Identity = {
      id: 'member',
      email: 'member@example.test',
      role: 'member',
      agentIds: [visible.id],
      agentAccess: { [visible.id]: 'chat', [hidden.id]: 'none' },
    };
    expect(auth.snapshot(actor).questions!.map((q) => q.agentId)).toEqual([visible.id]);
    expect(() =>
      auth.authorize(actor, 'question.answer', { id: q.id, text: 'Task' }),
    ).not.toThrow();
    expect(() =>
      auth.authorize({ ...actor, role: 'read-only' }, 'question.answer', {
        id: q.id,
        text: 'Task',
      }),
    ).toThrow();
    expect(() =>
      auth.authorize({ ...actor, agentAccess: { [visible.id]: 'view' } }, 'question.answer', {
        id: q.id,
        text: 'Task',
      }),
    ).toThrow();
    const channel = await core.execute('channel.save', {
      name: 'Private',
      leadId: visible.id,
      agentIds: [visible.id, hidden.id],
    });
    const privateQ = core.askQuestion(
      { agentId: visible.id, conversationId: channel.id, text: 'Private question?', options },
      'private',
    );
    expect(auth.snapshot(actor).questions!.some((q) => q.id === privateQ.id)).toBe(false);
    expect(() =>
      auth.authorize({ ...actor, role: 'admin' }, 'question.answer', {
        id: privateQ.id,
        option: 0,
      }),
    ).toThrow();
  } finally {
    core.store.close();
  }
});
it('validates question binding and bounds pending work without silently changing replay identity', async () => {
  const core = workspace();
  try {
    const agent = await core.execute('agent.create', { name: 'Bounded' }),
      other = await core.execute('agent.create', { name: 'Other' });
    expect(() =>
      core.askQuestion(
        { agentId: agent.id, conversationId: other.id, text: 'Wrong thread', options },
        'wrong',
      ),
    ).toThrow('Conversation');
    const q = core.askQuestion({ agentId: agent.id, text: 'Choose', options }, 'same');
    expect(core.askQuestion({ agentId: agent.id, text: 'Choose', options }, 'same')).toEqual(q);
    expect(() => core.askQuestion({ agentId: agent.id, text: 'Changed', options }, 'same')).toThrow(
      'different content',
    );
    for (let i = 0; i < 6; i++)
      core.askQuestion({ agentId: agent.id, text: 'Question ' + i, options }, 'extra-' + i);
    expect(() =>
      core.askQuestion({ agentId: agent.id, text: 'Overflow', options }, 'overflow'),
    ).toThrow('pending questions');
    expect(() =>
      core.askQuestion(
        { agentId: agent.id, text: 'Invalid', options: options.slice(0, 2) },
        'invalid',
      ),
    ).toThrow();
  } finally {
    core.store.close();
  }
});

it('pauses and resumes the real HTTP tool loop without converting a question into a provider error', async () => {
  const core = workspace(),
    runtime = new Runtime(core);
  let calls = 0;
  const bodies: string[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => bodies.push(body));
    res.setHeader('Content-Type', 'text/event-stream');
    const delta =
      ++calls === 1
        ? {
            tool_calls: [
              {
                index: 0,
                id: 'ask-user-call',
                type: 'function',
                function: {
                  name: 'ask_user',
                  arguments: JSON.stringify({ text: 'Which direction?', options }),
                },
              },
            ],
          }
        : { content: 'Research continuation from the actual HTTP fixture' };
    res.end('data: ' + JSON.stringify({ choices: [{ delta }] }) + '\n\ndata: [DONE]\n\n');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  try {
    registerProviders(core, new Secrets(core.store), runtime, {});
    const provider = await core.execute('provider.save', {
      name: 'Question HTTP fixture',
      baseUrl: 'http://127.0.0.1:' + (server.address() as { port: number }).port + '/v1',
      models: ['fixture'],
    });
    const agent = await core.execute('agent.create', {
      name: 'HTTP Asker',
      provider: provider.id,
      model: 'fixture',
    });
    const delivery = await core.execute('message.send', {
      agentId: agent.id,
      text: 'Investigate',
      clientMessageId: 'http-question-turn',
    });
    await vi.waitFor(() => expect(core.getDelivery(delivery.id).status).toBe('held'));
    expect(calls).toBe(1);
    const question = core.snapshot().questions!.find((q) => q.deliveryId === delivery.id)!;
    expect(core.snapshot().messages.some((m) => m.status === 'error')).toBe(false);
    const answered = await core.execute('question.answer', { id: question.id, option: 1 });
    await vi.waitFor(() =>
      expect(core.getDelivery(answered.answerDeliveryId).status).toBe('complete'),
    );
    expect(calls).toBe(2);
    expect(bodies[1]).toContain('Which direction?');
    expect(bodies[1]).toContain('Compare sources');
    expect(
      core
        .snapshot()
        .messages.some((m) => m.text === 'Research continuation from the actual HTTP fixture'),
    ).toBe(true);
  } finally {
    runtime.close();
    await runtime.settle();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    vi.unstubAllEnvs();
    core.store.close();
  }
});

it('archives answered questions with their transcript when automatic context rotation creates a thread', async () => {
  const core = workspace();
  try {
    const agent = await core.execute('agent.create', {
      name: 'Rotating questions',
      autoRotateContext: true,
      contextWindow: 1024,
    });
    const question = core.snapshot().questions![0];
    const answered = await core.execute('question.answer', {
      id: question.id,
      text: 'A concrete plan',
    });
    core.delivery({ ...core.getDelivery(answered.answerDeliveryId), status: 'complete' });
    core.message({
      id: 'large-completed-answer',
      agentId: agent.id,
      conversationId: agent.id,
      role: 'assistant',
      status: 'complete',
      text: 'Earlier answer '.repeat(200),
      createdAt: Date.now() + 1,
      pinned: false,
    });
    await core.execute('message.send', {
      agentId: agent.id,
      clientMessageId: 'after-rotation',
      text: 'A new task',
    });
    const archived = core.snapshot().threads.find((t) => t.rotationSource === agent.id)!;
    expect(archived).toBeDefined();
    expect(core.require('questions', question.id)).toMatchObject({
      conversationId: archived.id,
      status: 'answered',
    });
    expect(core.getDelivery(answered.answerDeliveryId).conversationId).toBe(archived.id);
  } finally {
    core.store.close();
  }
});

it('includes questions in verified workspace backups and permits an explicit answer after restore', async () => {
  const { workspaceBackup, restoreWorkspace } = await import('../server/backup');
  const core = workspace(),
    restored = workspace();
  try {
    const agent = await core.execute('agent.create', { name: 'Backed up questions' });
    const question = core.snapshot().questions![0];
    const bundle = workspaceBackup(core);
    expect(bundle.data.questions).toEqual([question]);
    restoreWorkspace(restored, bundle);
    expect(restored.snapshot().questions).toEqual([question]);
    const answered = await restored.execute('question.answer', {
      id: question.id,
      text: 'Continue after restore',
    });
    expect(restored.getDelivery(answered.answerDeliveryId)).toMatchObject({
      agentId: agent.id,
      text: 'Continue after restore',
    });
  } finally {
    core.store.close();
    restored.store.close();
  }
});

it('validates backup question references, accepts pre-question backups, and keeps replay immutable after restore', async () => {
  const { workspaceBackup, restoreWorkspace } = await import('../server/backup');
  const { createHash } = await import('node:crypto');
  const source = workspace(),
    invalid = workspace(),
    legacy = workspace(),
    restored = workspace();
  const seal = (bundle: any) => ({
    ...bundle,
    sha256: createHash('sha256').update(JSON.stringify(bundle.data)).digest('hex'),
  });
  try {
    await source.execute('agent.create', { name: 'Restore validation' });
    const question = source.snapshot().questions![0];
    const answered = await source.execute('question.answer', { id: question.id, option: 0 });
    const bundle = workspaceBackup(source);
    const broken = structuredClone(bundle);
    broken.data.questions[0].conversationId = 'missing-conversation';
    expect(() => restoreWorkspace(invalid, seal(broken))).toThrow('question conversation');
    expect(invalid.snapshot().agents).toEqual([]);
    const noQuestions = structuredClone(bundle);
    delete noQuestions.data.questions;
    restoreWorkspace(legacy, seal(noQuestions));
    expect(legacy.snapshot().questions).toEqual([]);
    restoreWorkspace(restored, bundle);
    await expect(
      restored.execute('question.answer', { id: question.id, option: 1 }),
    ).rejects.toThrow('already answered');
    expect(restored.getDelivery(answered.answerDeliveryId)).toBeDefined();
    expect(restored.snapshot().questions![0]).toEqual(answered);
  } finally {
    for (const core of [source, invalid, legacy, restored]) core.store.close();
  }
});
