import { it, expect, vi } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { executeAgentTool } from '../server/agent-tools';
function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/delegation-'))));
}
it('runs a bounded lead writer reviewer chain and returns one combined answer through persisted correlations', async () => {
  const core = workspace(),
    runtime = new Runtime(core);
  const calls: string[] = [];
  try {
    core.store.put('providers', {
      id: 'chain-fixture',
      name: 'Local chain fixture',
      kind: 'runner',
      enabled: true,
      models: ['fixture'],
    });
    const create = (name: string) =>
      core.execute('agent.create', { name, provider: 'chain-fixture', model: 'fixture' });
    const lead = await create('Lead'),
      writer = await create('Writer'),
      reviewer = await create('Reviewer');
    runtime.external = async (a, d, delta) => {
      calls.push(a.name + ':' + (d.summaryFor ? 'summary' : 'task'));
      if (a.id === lead.id && !d.summaryFor) {
        await executeAgentTool(
          core,
          a,
          d,
          'delegate',
          { toId: writer.id, text: 'Write and obtain review' },
          'writer',
        );
        delta('Waiting for Writer');
      } else if (a.id === writer.id && !d.summaryFor) {
        await executeAgentTool(
          core,
          a,
          d,
          'delegate',
          { toId: reviewer.id, text: 'Review draft' },
          'reviewer',
        );
        delta('Waiting for Reviewer');
      } else if (a.id === reviewer.id) {
        delta('Reviewed: include a constraint');
      } else {
        expect(d.noTools).toBe(true);
        expect(d.text).toContain('include a constraint');
        delta(
          a.id === writer.id
            ? 'Draft with review: include a constraint'
            : 'Combined answer\n- Writer: draft\n- Reviewer: include a constraint',
        );
      }
    };
    const root = await core.execute('message.send', {
      agentId: lead.id,
      text: 'Prepare reviewed answer',
      clientMessageId: 'chain-root',
    });
    await vi.waitFor(() =>
      expect(
        core
          .snapshot()
          .messages.some((m) => m.agentId === lead.id && m.text.startsWith('Combined answer')),
      ).toBe(true),
    );
    expect(calls).toEqual([
      'Lead:task',
      'Writer:task',
      'Reviewer:task',
      'Writer:summary',
      'Lead:summary',
    ]);
    expect(core.snapshot().deliveries.filter((d) => d.summaryFor === root.id)).toHaveLength(1);
    expect(
      core.snapshot().messages.filter((m) => m.text.startsWith('Update from Writer')),
    ).toHaveLength(1);
    runtime.schedule();
    await runtime.settle();
    expect(core.snapshot().deliveries.filter((d) => d.summaryFor === root.id)).toHaveLength(1);
  } finally {
    runtime.close();
    await runtime.settle();
    core.store.close();
  }
});

it('rejects cycles, excessive depth, policy denials and tools in summary turns without enqueueing work', async () => {
  const core = workspace();
  try {
    const agents = await Promise.all(
      ['A', 'B', 'C', 'D', 'E'].map((name) => core.execute('agent.create', { name })),
    );
    const source = await core.execute('message.send', {
      agentId: agents[0].id,
      text: 'Root',
      clientMessageId: 'policy-root',
    });
    core.delivery({ ...source, status: 'running' });
    const child: any = await executeAgentTool(
      core,
      agents[0],
      source,
      'delegate',
      { toId: agents[1].id, text: 'Work' },
      'one',
    );
    core.delivery({ ...child, status: 'running' });
    await expect(
      executeAgentTool(
        core,
        agents[1],
        child,
        'delegate',
        { toId: agents[0].id, text: 'loop' },
        'loop',
      ),
    ).rejects.toThrow('loops');
    core.store.put('communicationPolicies', { id: agents[1].id, allowed: [] });
    await expect(
      executeAgentTool(
        core,
        agents[1],
        child,
        'delegate',
        { toId: agents[2].id, text: 'denied' },
        'denied',
      ),
    ).rejects.toThrow('policy');
    core.store.put('communicationPolicies', { id: agents[1].id, allowed: [agents[2].id] });
    const deep = {
      ...child,
      status: 'running',
      delegationPath: agents.slice(0, 4).map((agent) => agent.id),
    };
    core.delivery(deep);
    await expect(
      executeAgentTool(
        core,
        agents[1],
        deep,
        'delegate',
        { toId: agents[4].id, text: 'too deep' },
        'deep',
      ),
    ).rejects.toThrow('four teammates');
    core.delivery({ ...child, noTools: true, status: 'running' });
    await expect(
      executeAgentTool(
        core,
        agents[1],
        child,
        'ask_user',
        { text: 'No tools', options: [] },
        'no-tools',
      ),
    ).rejects.toThrow('cannot use tools');
    expect(core.snapshot().deliveries).toHaveLength(2);
  } finally {
    core.store.close();
  }
});

it('waits for a delegated user question, carries the answer correlation and resumes its lead only once', async () => {
  const core = workspace(),
    runtime = new Runtime(core);
  try {
    core.store.put('providers', {
      id: 'asks',
      name: 'Offline asking fixture',
      kind: 'runner',
      enabled: true,
      models: ['fixture'],
    });
    const lead = await core.execute('agent.create', {
        name: 'Lead',
        provider: 'asks',
        model: 'fixture',
      }),
      peer = await core.execute('agent.create', {
        name: 'Peer',
        provider: 'asks',
        model: 'fixture',
      });
    runtime.external = async (a, d, delta) => {
      if (a.id === lead.id && !d.summaryFor) {
        await executeAgentTool(
          core,
          a,
          d,
          'delegate',
          { toId: peer.id, text: 'Ask a preference' },
          'peer',
        );
        delta('Waiting');
      } else if (a.id === peer.id && !d.continuationOf)
        await executeAgentTool(
          core,
          a,
          d,
          'ask_user',
          {
            text: 'Which format?',
            options: [
              { label: 'Short', hint: 'Brief' },
              { label: 'Long', hint: 'Detailed' },
              { label: 'List', hint: 'Bullets' },
            ],
          },
          'preference',
        );
      else delta(a.id === peer.id ? 'Preference applied' : 'Combined preference');
    };
    const root = await core.execute('message.send', {
      agentId: lead.id,
      text: 'Format task',
      clientMessageId: 'ask-delegate',
    });
    await vi.waitFor(() =>
      expect(
        core
          .snapshot()
          .deliveries.some((d) => d.parentDeliveryId === root.id && d.status === 'held'),
      ).toBe(true),
    );
    expect(core.snapshot().deliveries.some((d) => d.summaryFor === root.id)).toBe(false);
    const question = core.snapshot().questions!.find((q) => q.agentId === peer.id && q.deliveryId)!;
    await core.execute('question.answer', { id: question.id, option: 0 });
    await vi.waitFor(() =>
      expect(core.snapshot().messages.some((m) => m.text === 'Combined preference')).toBe(true),
    );
    expect(
      core.snapshot().messages.filter((m) => m.text.startsWith('Update from Peer')),
    ).toHaveLength(1);
  } finally {
    runtime.close();
    await runtime.settle();
    core.store.close();
  }
});

it('rolls back a failed synthesis enqueue and recovers explicitly without duplicate reply blocks', async () => {
  const { advanceDelegations } = await import('../server/delegation');
  const core = workspace();
  try {
    const lead = await core.execute('agent.create', { name: 'Lead' }),
      peer = await core.execute('agent.create', { name: 'Peer' });
    const source = await core.execute('message.send', {
      agentId: lead.id,
      text: 'Task',
      clientMessageId: 'failure-parent',
    });
    core.delivery({ ...source, status: 'running' });
    const child: any = await executeAgentTool(
      core,
      lead,
      source,
      'delegate',
      { toId: peer.id, text: 'Task' },
      'work',
    );
    core.delivery({ ...source, status: 'complete' });
    core.delivery({ ...child, status: 'error', error: 'Local fixture error' });
    const enqueue = vi.spyOn(core, 'enqueue').mockImplementation(() => {
      throw new Error('Fixture DB outage');
    });
    advanceDelegations(core);
    expect(core.getDelivery(source.id).replyError).toBeTruthy();
    expect(core.snapshot().messages.filter((m) => m.text.startsWith('Update from'))).toEqual([]);
    enqueue.mockRestore();
    await core.execute('delivery.resumeReplies', { id: source.id });
    advanceDelegations(core);
    advanceDelegations(core);
    expect(core.snapshot().deliveries.filter((d) => d.summaryFor === source.id)).toHaveLength(1);
    expect(
      core.snapshot().messages.filter((m) => m.text.startsWith('Update from Peer')),
    ).toHaveLength(1);
    expect(core.snapshot().deliveries.find((d) => d.summaryFor === source.id)?.text).toContain(
      '[error]',
    );
  } finally {
    core.store.close();
  }
});

it('backs up correlations but pauses new synthesis after restore until explicit resume', async () => {
  const { workspaceBackup, restoreWorkspace } = await import('../server/backup');
  const { advanceDelegations } = await import('../server/delegation');
  const core = workspace(),
    restored = workspace();
  try {
    const lead = await core.execute('agent.create', { name: 'Lead' }),
      peer = await core.execute('agent.create', { name: 'Peer' });
    const source = await core.execute('message.send', {
      agentId: lead.id,
      text: 'Backup task',
      clientMessageId: 'backup-parent',
    });
    core.delivery({ ...source, status: 'running' });
    const child: any = await executeAgentTool(
      core,
      lead,
      source,
      'delegate',
      { toId: peer.id, text: 'Work' },
      'backup-child',
    );
    core.delivery({ ...source, status: 'complete' });
    core.delivery({ ...child, status: 'complete' });
    restoreWorkspace(restored, workspaceBackup(core));
    advanceDelegations(restored);
    expect(restored.snapshot().deliveries.find((d) => d.id === child.id)?.parentDeliveryId).toBe(
      source.id,
    );
    expect(restored.snapshot().deliveries.some((d) => d.summaryFor === source.id)).toBe(false);
    await restored.execute('delivery.resumeReplies', { id: source.id });
    advanceDelegations(restored);
    expect(restored.snapshot().deliveries.filter((d) => d.summaryFor === source.id)).toHaveLength(
      1,
    );
  } finally {
    core.store.close();
    restored.store.close();
  }
});

it('creates an exact timezone cron routine and one real run-now delivery idempotently, rejecting invalid schedules', async () => {
  const core = workspace();
  try {
    const lead = await core.execute('agent.create', { name: 'Lead' });
    // Schedule semantics are under test here; the prompt itself is covered by tests/r21-11-permission.test.ts.
    core.sessionAllowances.add(lead.id + ':schedule_task');
    const source = await core.execute('message.send', {
      agentId: lead.id,
      text: 'Schedule weekday review',
      clientMessageId: 'schedule-source',
    });
    core.delivery({ ...source, status: 'running' });
    const input = {
      name: 'Weekday review',
      prompt: 'Ask Writer for a reviewed draft',
      cron: '0 9 * * 1-5',
      timezone: 'Asia/Kolkata',
    };
    const created: any = await executeAgentTool(
      core,
      lead,
      source,
      'schedule_task',
      input,
      'schedule',
    );
    const replay: any = await executeAgentTool(
      core,
      lead,
      source,
      'schedule_task',
      input,
      'schedule',
    );
    expect(replay.id).toBe(created.id);
    expect(replay.runNowDeliveryId).toBe(created.runNowDeliveryId);
    expect(created).toMatchObject({ cron: input.cron, timezone: input.timezone });
    expect(core.snapshot().routines).toHaveLength(1);
    expect(core.getDelivery(created.runNowDeliveryId)).toMatchObject({
      agentId: lead.id,
      routineId: created.id,
      status: 'queued',
      text: input.prompt,
    });
    for (const invalid of [
      { ...input, cron: 'invalid' },
      { ...input, timezone: 'Unknown/Zone' },
    ])
      await expect(
        executeAgentTool(core, lead, source, 'schedule_task', invalid, 'bad-' + invalid.cron),
      ).rejects.toThrow();
    expect(core.snapshot().routines).toHaveLength(1);
  } finally {
    core.store.close();
  }
});

it('recovers completed peer results on server restart and honors a newly revoked communication policy', async () => {
  const core = workspace();
  let runtime: Runtime | undefined;
  try {
    core.store.put('providers', {
      id: 'restart',
      name: 'Restart fixture',
      kind: 'runner',
      enabled: true,
      models: ['fixture'],
    });
    const lead = await core.execute('agent.create', {
        name: 'Lead',
        provider: 'restart',
        model: 'fixture',
      }),
      peer = await core.execute('agent.create', { name: 'Peer' });
    const source = await core.execute('message.send', {
      agentId: lead.id,
      text: 'Recovery task',
      clientMessageId: 'restart-parent',
    });
    core.delivery({ ...source, status: 'running' });
    const child: any = await executeAgentTool(
      core,
      lead,
      source,
      'delegate',
      { toId: peer.id, text: 'Work' },
      'restart-child',
    );
    core.message({
      id: 'restart-result',
      deliveryId: child.id,
      agentId: peer.id,
      conversationId: peer.id,
      role: 'assistant',
      text: 'Peer-only fixture response',
      status: 'complete',
      createdAt: Date.now(),
      pinned: false,
    });
    core.delivery({ ...source, status: 'complete' });
    core.delivery({ ...child, status: 'complete' });
    core.store.put('communicationPolicies', { id: lead.id, allowed: [] });
    runtime = new Runtime(core);
    runtime.external = async (_agent, delivery, delta) => {
      expect(delivery.text).not.toContain('Peer-only fixture response');
      expect(delivery.text).toContain('no longer permitted');
      delta('Teammate reply unavailable');
    };
    await vi.waitFor(() =>
      expect(
        core.snapshot().messages.some((message) => message.text === 'Teammate reply unavailable'),
      ).toBe(true),
    );
    runtime.schedule();
    await runtime.settle();
    expect(core.snapshot().deliveries.filter((row) => row.summaryFor === source.id)).toHaveLength(
      1,
    );
  } finally {
    runtime?.close();
    await runtime?.settle();
    core.store.close();
  }
});

it('scopes explicit reply resume to conversation chat grants for members and restricted administrators', async () => {
  const { Auth } = await import('../server/auth');
  const core = workspace();
  try {
    const lead = await core.execute('agent.create', { name: 'Lead' }),
      hidden = await core.execute('agent.create', { name: 'Hidden' });
    const channel = await core.execute('channel.save', {
      name: 'Scoped replies',
      leadId: lead.id,
      agentIds: [lead.id, hidden.id],
    });
    const source = core.enqueue({
      agentId: lead.id,
      conversationId: channel.id,
      routedAgentId: lead.id,
      text: 'Protected task',
      clientMessageId: 'authority-parent',
    });
    core.delivery({ ...source, status: 'complete', repliesPaused: true });
    const auth = new Auth(core, 'local-fixture');
    const actor = {
      id: 'scoped',
      email: 'scope@example.test',
      role: 'admin' as const,
      agentIds: [lead.id],
      agentAccess: { [lead.id]: 'chat' as const, [hidden.id]: 'none' as const },
    };
    expect(() => auth.authorize(actor, 'delivery.resumeReplies', { id: source.id })).toThrow();
    expect(() =>
      auth.authorize({ ...actor, role: 'member' }, 'delivery.resumeReplies', { id: source.id }),
    ).toThrow();
    expect(() =>
      auth.authorize({ ...actor, role: 'read-only' }, 'delivery.resumeReplies', { id: source.id }),
    ).toThrow();
  } finally {
    core.store.close();
  }
});

it('retains earlier summaries and creates one new result revision after an explicit peer retry', async () => {
  const { advanceDelegations } = await import('../server/delegation');
  const { delegationResult } = await import('../shared/delegation');
  const core = workspace();
  try {
    const lead = await core.execute('agent.create', { name: 'Lead' }),
      peer = await core.execute('agent.create', { name: 'Peer' });
    const source = await core.execute('message.send', {
      agentId: lead.id,
      text: 'Retry result',
      clientMessageId: 'revision-root',
    });
    core.delivery({ ...source, status: 'running' });
    const child: any = await executeAgentTool(
      core,
      lead,
      source,
      'delegate',
      { toId: peer.id, text: 'Work' },
      'retry-peer',
    );
    core.delivery({ ...source, status: 'complete' });
    core.delivery({ ...child, status: 'error' });
    advanceDelegations(core);
    const first = core.snapshot().deliveries.find((row) => row.summaryFor === source.id)!;
    core.delivery({ ...first, status: 'complete' });
    const retried = await core.execute('delivery.retry', {
      id: child.id,
      clientMessageId: 'explicit-peer-retry',
    });
    advanceDelegations(core);
    expect(core.snapshot().deliveries.filter((row) => row.summaryFor === source.id)).toHaveLength(
      1,
    );
    core.delivery({ ...retried, status: 'complete' });
    advanceDelegations(core);
    advanceDelegations(core);
    const summaries = core.snapshot().deliveries.filter((row) => row.summaryFor === source.id);
    expect(summaries).toHaveLength(2);
    expect(summaries.map((row) => row.summaryRevision)).toEqual([1, 2]);
    expect(
      delegationResult(core.snapshot().deliveries, core.getDelivery(source.id)),
    ).toBeUndefined();
    core.delivery({ ...summaries[1], status: 'complete' });
    expect(delegationResult(core.snapshot().deliveries, core.getDelivery(source.id))?.id).toBe(
      summaries[1].id,
    );
    expect(
      core.snapshot().messages.filter((message) => message.text.startsWith('Update from Peer')),
    ).toHaveLength(2);
  } finally {
    core.store.close();
  }
});

it('moves outstanding child correlations to the user-answer continuation instead of synthesizing around it', async () => {
  const core = workspace();
  try {
    const lead = await core.execute('agent.create', { name: 'Lead' }),
      peer = await core.execute('agent.create', { name: 'Peer' });
    const source = await core.execute('message.send', {
      agentId: lead.id,
      text: 'Delegate then clarify',
      clientMessageId: 'clarify-parent',
    });
    core.delivery({ ...source, status: 'running' });
    const child: any = await executeAgentTool(
      core,
      lead,
      source,
      'delegate',
      { toId: peer.id, text: 'Work' },
      'clarify-child',
    );
    const question = core.askQuestion(
      {
        agentId: lead.id,
        deliveryId: source.id,
        text: 'Choose format',
        options: [
          { label: 'Short', hint: 'Brief' },
          { label: 'Long', hint: 'Detailed' },
          { label: 'List', hint: 'Bullets' },
        ],
      },
      'clarify',
    );
    core.delivery({ ...core.getDelivery(source.id), status: 'held' });
    const answered = await core.execute('question.answer', { id: question.id, option: 0 });
    expect(core.getDelivery(child.id).parentDeliveryId).toBe(answered.answerDeliveryId);
    const { advanceDelegations } = await import('../server/delegation');
    core.delivery({ ...core.getDelivery(child.id), status: 'complete' });
    advanceDelegations(core);
    expect(core.snapshot().deliveries.some((row) => row.summaryFor)).toBe(false);
    core.delivery({ ...core.getDelivery(answered.answerDeliveryId), status: 'complete' });
    advanceDelegations(core);
    expect(core.snapshot().deliveries.find((row) => row.summaryFor)?.summaryFor).toBe(
      answered.answerDeliveryId,
    );
  } finally {
    core.store.close();
  }
});

it('does not let a chat-only tool caller bypass schedule management grants', async () => {
  const { actors } = await import('../server/request-context');
  const core = workspace();
  try {
    const lead = await core.execute('agent.create', { name: 'Lead' });
    // Schedule semantics are under test here; the prompt itself is covered by tests/r21-11-permission.test.ts.
    core.sessionAllowances.add(lead.id + ':schedule_task');
    const source = await core.execute('message.send', {
      agentId: lead.id,
      text: 'Schedule task',
      clientMessageId: 'chat-only-schedule',
    });
    core.delivery({ ...source, status: 'running' });
    await actors.run(
      {
        id: 'chat-member',
        email: 'chat@example.test',
        role: 'member',
        agentIds: [lead.id],
        agentAccess: { [lead.id]: 'chat' },
      },
      () =>
        expect(
          executeAgentTool(
            core,
            lead,
            source,
            'schedule_task',
            { name: 'Forbidden', prompt: 'No task', cron: '0 9 * * 1-5', timezone: 'UTC' },
            'forbidden',
          ),
        ).rejects.toThrow('Manage permission'),
    );
    expect(core.snapshot().routines).toEqual([]);
    expect(core.snapshot().deliveries).toHaveLength(1);
  } finally {
    core.store.close();
  }
});
