import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Auth } from '../server/auth';
import { actors } from '../server/request-context';
import { memberPacket } from '../shared/channel-packet';
import { deterministicRoute, mentionedMembers } from '../shared/channel-routing';
import { RuntimeReleaseManager, verifyRuntime } from '../server/runtime-release';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerRunner, runJsonLines } from '../server/runner';
import { registerMcp } from '../server/mcp-client';
import { executeAgentTool } from '../server/agent-tools';
import { beginWorkStep } from '../server/work-steps';
import { CommandGateway } from '../server/api-security';
import { hiddenQuietMessage } from '../shared/quiet-run';
import { registerCustomers } from '../server/customers';

async function workspace(run: (core: Core) => Promise<void>) {
  const dir = mkdtempSync(join(tmpdir(), 'review-fixture-'));
  const core = new Core(new Store(dir));
  try {
    await run(core);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
async function channelFixture(core: Core) {
  const a = await core.execute('agent.create', { name: 'Ann' });
  const b = await core.execute('agent.create', { name: 'Ann Marie' });
  const channel = await core.execute('channel.save', {
    name: 'Fixture',
    agentIds: [a.id, b.id],
    leadId: a.id,
  });
  const input = {
    agentId: a.id,
    conversationId: channel.id,
    clientMessageId: 'request',
    text: '@Ann review',
  };
  return { a, b, channel, input };
}
it('serializes a replay while asynchronous routing is unresolved', () =>
  workspace(async (core) => {
    const { a, b, input } = await channelFixture(core);
    let release!: () => void;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    const router = vi.fn(async () => {
      await gate;
      return [a.id, b.id];
    });
    core.routeChannel = router;
    const ambiguous = { ...input, text: 'Investigate the local fixture' };
    const first = core.execute('message.send', ambiguous);
    await vi.waitFor(() => expect(router).toHaveBeenCalledTimes(1));
    const replay = core.execute('message.send', ambiguous);
    release();
    expect((await first).fanout).toEqual((await replay).fanout);
    expect(router).toHaveBeenCalledTimes(1);
    expect(core.store.all('channelRoots')).toHaveLength(2);
  }));
it('resumes atomically, binds root ownership and gives explicit recipients priority', () =>
  workspace(async (core) => {
    const { a, b, channel, input } = await channelFixture(core);
    const first = await core.execute('message.send', input);
    core.delivery({ ...first, status: 'stopped' });
    core.store.put('channelTasks', { id: channel.id, status: 'stopped' });
    await expect(
      core.execute('message.send', {
        ...input,
        text: 'continue',
        clientMessageId: 'bad-resume',
        attachments: [{ name: 'broken.png', size: 1, content: 'data:image/png;base64,AA==' }],
      }),
    ).rejects.toThrow('Image attachment');
    expect(core.store.get<any>('channelTasks', channel.id).status).toBe('stopped');
    const resumed = await core.execute('message.send', {
      ...input,
      text: 'continue',
      clientMessageId: 'resumed',
    });
    expect(resumed.rootTaskId).toBe(first.rootTaskId);
    core.delivery({ ...first, status: 'stopped' });
    expect(core.store.get<any>('channelRoots', first.rootTaskId)).toMatchObject({
      deliveryId: resumed.id,
      status: 'queued',
    });
    const explicit = await core.execute('message.send', {
      ...input,
      text: 'continue',
      recipientId: b.id,
      clientMessageId: 'explicit',
    });
    expect(explicit.agentId).toBe(b.id);
    expect(explicit.rootTaskId).not.toBe(first.rootTaskId);
    expect(a.id).not.toBe(b.id);
  }));
it('enforces the same twenty-assignment cap on resume, allowing nineteen', () =>
  workspace(async (core) => {
    const { channel, input } = await channelFixture(core);
    const first = await core.execute('message.send', input);
    core.delivery({ ...first, status: 'error' });
    for (let i = 0; i < 20; i++)
      core.enqueue({ ...input, routedAgentId: first.agentId, clientMessageId: 'pending-' + i });
    await expect(
      core.execute('message.send', { ...input, text: 'continue', clientMessageId: 'cap' }),
    ).rejects.toThrow('cap');
    const pending = core.snapshot().deliveries.find((d) => d.clientMessageId === 'pending-0')!;
    await core.execute('queue.delete', { id: pending.id });
    const resumed = await core.execute('message.send', {
      ...input,
      text: 'continue',
      clientMessageId: 'under-cap',
    });
    expect(resumed.rootTaskId).toBe(first.rootTaskId);
    expect(core.store.get<any>('channelTasks', channel.id).status).toBe('running');
  }));
it('does not create orphan roots for legacy replay and never recreates canceled fanout', () =>
  workspace(async (core) => {
    const { input } = await channelFixture(core);
    const legacy = core.enqueue(input);
    expect((await core.execute('message.send', input)).id).toBe(legacy.id);
    expect(core.store.all('channelRoots')).toHaveLength(0);
    const fanout = await core.execute('message.send', {
      ...input,
      text: '@everyone inspect',
      clientMessageId: 'fanout',
    });
    await core.execute('queue.delete', { id: fanout.fanout[0] });
    const receipt = await core.execute('message.send', {
      ...input,
      text: '@everyone inspect',
      clientMessageId: 'fanout',
    });
    expect(receipt.fanout).toEqual([fanout.fanout[1]]);
    expect(receipt.cancelled).toBe(true);
    expect(core.store.get<any>('channelRoots', fanout.rootTaskId).status).toBe('cancelled');
    await core.execute('queue.delete', { id: fanout.fanout[1] });
    expect(
      (
        await core.execute('message.send', {
          ...input,
          text: '@everyone inspect',
          clientMessageId: 'fanout',
        })
      ).fanout,
    ).toEqual([]);
  }));
it('reauthorizes queued sends and refuses channel mutation during a routing await', () =>
  workspace(async (core) => {
    const { a, b, channel, input } = await channelFixture(core);
    const auth = new Auth(core, 'fixture');
    const actor: any = { id: 'member', role: 'member', agentIds: [a.id, b.id], agentAccess: {} };
    actor.sessionId = 'fixture-session';
    auth.save({
      ...actor,
      email: 'member@example.test',
      password: 'unused-fixture-hash',
      disabled: false,
      createdAt: 0,
    });
    core.store.db
      .prepare('INSERT INTO auth_sessions VALUES(?,?,?)')
      .run(
        actor.sessionId,
        Date.now() + 60000,
        JSON.stringify({ id: actor.sessionId, userId: actor.id, expiresAt: Date.now() + 60000 }),
      );
    let release!: () => void;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    let entered!: () => void;
    const ready = new Promise<void>((r) => {
      entered = r;
    });
    core.routeChannel = async () => {
      entered();
      await gate;
      return [a.id];
    };
    const text = { ...input, text: 'Investigate a local fixture' };
    const first = actors.run(actor, () => core.execute('message.send', text));
    await ready;
    const queued = actors.run(actor, () =>
      core.execute('message.send', { ...text, clientMessageId: 'queued' }),
    );
    core.store.put('channels', { ...channel, agentIds: [a.id] });
    auth.save({ ...auth.user(actor.id)!, agentIds: [] });
    release();
    await expect(first).rejects.toThrow('Channel changed');
    await expect(queued).rejects.toThrow();
    expect(core.store.all('channelRoots')).toHaveLength(0);
  }));
it.each(['grants', 'disabled', 'session'] as const)(
  'rejects a queued channel send after persisted %s revocation without mutating its captured actor',
  (revocation) =>
    workspace(async (core) => {
      const { a, b, input } = await channelFixture(core);
      const auth = new Auth(core, 'fixture');
      const actor: any = {
        id: 'member',
        email: 'member@example.test',
        role: 'member',
        agentIds: [a.id, b.id],
        agentAccess: {},
        sessionId: 'fixture-session',
      };
      auth.save({ ...actor, password: 'unused-fixture-hash', disabled: false, createdAt: 0 });
      core.store.db
        .prepare('INSERT INTO auth_sessions VALUES(?,?,?)')
        .run(
          actor.sessionId,
          Date.now() + 60000,
          JSON.stringify({ id: actor.sessionId, userId: actor.id, expiresAt: Date.now() + 60000 }),
        );
      let release!: () => void;
      let entered!: () => void;
      const gate = new Promise<void>((r) => {
        release = r;
      });
      const ready = new Promise<void>((r) => {
        entered = r;
      });
      core.routeChannel = async () => {
        entered();
        await gate;
        return [a.id];
      };
      const first = actors.run(actor, () =>
        core.execute('message.send', { ...input, text: 'Investigate fixture' }),
      );
      await ready;
      const queued = actors.run(actor, () =>
        core.execute('message.send', {
          ...input,
          text: '@everyone fixture',
          clientMessageId: 'queued-revoked',
        }),
      );
      // Attach rejection handlers before releasing the concurrently pending operations.
      const results = Promise.allSettled([first, queued]);
      if (revocation === 'session')
        core.store.db.prepare('DELETE FROM auth_sessions WHERE id=?').run(actor.sessionId);
      else
        auth.save({
          ...auth.user(actor.id)!,
          ...(revocation === 'disabled' ? { disabled: true } : { agentIds: [] }),
        });
      release();
      expect((await results).map((r) => r.status)).toEqual(['rejected', 'rejected']);
      expect(actor.agentIds).toEqual([a.id, b.id]);
      expect(core.store.all('channelRoots')).toHaveLength(0);
      expect(core.snapshot().deliveries).toHaveLength(0);
    }),
);
it('includes legacy, late and budget-omitted peer replies exactly once by observed IDs', () => {
  const base = {
    memberId: 'a',
    answerers: [],
    requestSequence: 3,
    cursor: 2,
    seenMessageIds: [],
    replies: [
      { id: 'legacy', memberId: 'b', sequence: 0, text: 'before upgrade' },
      { id: 'large', memberId: 'b', sequence: 1, text: 'x'.repeat(17000) },
      { id: 'later', memberId: 'b', sequence: 1, text: 'late completion' },
      { id: 'current', memberId: 'b', sequence: 3, text: 'never include current' },
    ],
  };
  const first = memberPacket(base);
  expect(first.messageIds).toEqual(['legacy']);
  const second = memberPacket({ ...base, seenMessageIds: first.messageIds });
  expect(second.messageIds).toEqual(['large']);
  const third = memberPacket({
    ...base,
    seenMessageIds: [...first.messageIds, ...second.messageIds],
  });
  expect(third.messageIds).toEqual(['later']);
  expect(third.text).toContain('late completion');
  expect(third.text).not.toContain('never include current');
});
it('prefers longest overlapping names but preserves separate mentions and names', () => {
  const members = [
    { id: 'a', name: 'Ann' },
    { id: 'b', name: 'Ann Marie' },
    { id: 'c', name: 'Ann-Marie' },
  ];
  expect(mentionedMembers('@Ann Marie review', members)).toEqual(['b']);
  expect(mentionedMembers('@Ann and @Ann Marie review', members)).toEqual(['a', 'b']);
  expect(
    deterministicRoute({ text: 'Please ask Ann-Marie', members, tasks: [], leadId: 'a' }),
  ).toEqual(['c']);
  expect(
    deterministicRoute({ text: 'Ann and Ann-Marie', members, tasks: [], leadId: 'a' }),
  ).toEqual(['a', 'c']);
});
it('does not let trace writes replace a successful tool result or original tool error', () =>
  workspace(async (core) => {
    const agent = await core.execute('agent.create', { name: 'Tool fixture' });
    const d = core.enqueue({ agentId: agent.id, text: 'Fixture', clientMessageId: 'trace' });
    core.delivery({ ...d, status: 'running' });
    const persist = core.delivery.bind(core);
    vi.spyOn(core, 'delivery').mockImplementation((value) => {
      if (value.workSteps?.some((step) => step.outcome !== 'running'))
        throw Error('trace unavailable');
      return persist(value);
    });
    await expect(executeAgentTool(core, agent, d, 'unknown', {}, 'one')).rejects.toThrow(
      'Unknown agent tool',
    );
    await expect(executeAgentTool(core, agent, d, 'teammates', {}, 'two')).resolves.toBeDefined();
  }));
it('work-step completion after deletion is harmless and successful unreported outcomes are unknown', () =>
  workspace(async (core) => {
    const agent = await core.execute('agent.create', { name: 'Work fixture' });
    const d = core.enqueue({ agentId: agent.id, text: 'Fixture', clientMessageId: 'work' });
    const finish = beginWorkStep(core, d.id, 'fixed', {});
    finish('unknown');
    expect(core.getDelivery(d.id).workSteps![0].outcome).toBe('unknown');
    const deleted = beginWorkStep(core, d.id, 'fixed', {});
    core.store.db.prepare('DELETE FROM deliveries WHERE id=?').run(d.id);
    expect(() => deleted('error')).not.toThrow();
  }));
it('never persists read polls as command receipts, but retains write replay protection', () =>
  workspace(async (core) => {
    const gateway = new CommandGateway(core, new Secrets(core.store));
    for (const name of ['team.state', 'depth.list', 'runner.status']) {
      core.handlers.set(name, () => ({ messages: ['fixture'] }));
      await gateway.execute(name, {}, 'poll-' + name.replace('.', '-'));
    }
    expect(core.store.all('commandReceipts')).toHaveLength(0);
    await gateway.execute('agent.create', { name: 'Receipt fixture' }, 'write-id');
    await gateway.execute('agent.create', { name: 'Receipt fixture' }, 'write-id');
    expect(core.store.all('commandReceipts')).toHaveLength(1);
    expect(core.snapshot().agents).toHaveLength(1);
  }));
it('read-only presence and receipts cannot write, and branched quiet copies remain visible', () =>
  workspace(async (core) => {
    const auth = new Auth(core, 'fixture');
    for (const name of ['team.heartbeat', 'team.read', 'team.send', 'team.typing'])
      expect(() => auth.authorize({ role: 'read-only' } as any, name, {})).toThrow('Read-only');
    expect(() => auth.authorize({ role: 'read-only' } as any, 'team.state', {})).not.toThrow();
    const run: any = { id: 'quiet', conversationId: 'original', quiet: true };
    const message: any = { id: 'copy', deliveryId: 'quiet', conversationId: 'branch' };
    expect(hiddenQuietMessage(message, [run])).toBe(false);
  }));
it('preserves JSON-shaped legacy tag literals while explicitly encoded exports round-trip', () =>
  workspace(async (core) => {
    registerCustomers(core);
    await core.execute('customer.csv', { csv: 'name,tags\r\nLiteral,[]\r\nOther,"[""vip""]"' });
    expect(core.store.all<any>('customers').map((r) => r.tags)).toEqual([['[]'], ['["vip"]']]);
  }));
it('fails activation safely on initialization errors, metadata collision, missing rollback pin and probe mutation', async () => {
  const root = mkdtempSync(join(tmpdir(), 'review-runtime-'));
  const bytes = 'fixture';
  const pin = {
    version: '1',
    executable: 'launcher',
    files: { launcher: createHash('sha256').update(bytes).digest('hex') },
  };
  writeFileSync(join(root, 'launcher'), bytes);
  let held = false,
    failInit = true;
  const states: string[] = [];
  const manager = new RuntimeReleaseManager({
    blocked: () => [],
    active: () => undefined,
    save: () => {},
    hold: (_id, v) => {
      held = v;
    },
    idle: async () => {},
    state: (_id, state) => {
      states.push(state);
      if (failInit && state === 'downloading') throw Error('init failure');
    },
  });
  try {
    await expect(
      manager.activate(
        'local',
        async () => ({ root, pin }),
        async () => {},
      ),
    ).rejects.toThrow('init failure');
    expect(held).toBe(false);
    failInit = false;
    await expect(
      manager.activate(
        'local',
        async () => ({ root, pin }),
        async () => {
          writeFileSync(join(root, 'launcher'), 'changed');
        },
      ),
    ).rejects.toThrow('hash');
    expect(held).toBe(false);
    expect(states.at(-1)).toBe('failed');
    expect(() =>
      verifyRuntime(
        root,
        {
          ...pin,
          executable: 'pinned-version.json',
          files: { 'pinned-version.json': pin.files.launcher },
        },
        [],
        'local',
      ),
    ).toThrow('Invalid pinned file');
    writeFileSync(join(root, 'launcher'), bytes);
    const rollback = new RuntimeReleaseManager({
      blocked: () => [],
      active: () => ({ root, pin }),
      save: () => {},
      hold: () => {},
      idle: async () => {},
      state: (_id, state) => states.push(state),
    });
    await expect(
      rollback.activate(
        'local',
        async () => {
          throw Error('stage');
        },
        async () => {},
      ),
    ).rejects.toThrow('stage');
    expect(states.at(-1)).toBe('failed');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
it('refuses unenforceable tool-less command adapters before spawning a child', async () => {
  await expect(
    runJsonLines(
      {
        id: 'fixture',
        name: 'Fixture',
        command: process.execPath,
        args: [],
        adapterId: 'claude',
        models: [],
        enabled: true,
        versionArgs: [],
        modelsArgs: [],
      },
      { prompt: 'fixture', toolsAllowed: false },
      () => {},
      new AbortController().signal,
    ),
  ).rejects.toThrow('cannot enforce tool-less');
});
for (const change of ['grant', 'target', 'clear', 'expiry'])
  it('rechecks MCP ' + change + ' after renewal before granting always or spawning', () =>
    workspace(async (core) => {
      const secrets = new Secrets(core.store);
      registerMcp(core, secrets);
      const agent = await core.execute('agent.create', { name: 'MCP fixture' });
      const server = await core.execute('mcp.save', {
        name: 'Fixture',
        executable: process.execPath,
        args: [resolve('tests/fixtures/mcp-server.mjs')],
        enabled: true,
      });
      core.store.put('mcpGrants', { id: server.id + '-' + agent.id, tools: [] });
      core.store.put('mcpTargets', { id: server.id + '-' + agent.id, accountId: 'one' });
      core.store.put('mcpAccounts', {
        id: 'one',
        serverId: server.id,
        expiresAt: Date.now() + 60000,
      });
      core.store.put('mcpApprovals', {
        id: 'approval',
        status: 'pending',
        agentId: agent.id,
        serverId: server.id,
        accountId: 'one',
        targetAccountId: 'one',
        tool: 'echo',
        args: {},
      });
      let release!: (value: any) => void;
      core.handlers.set(
        'mcp.renew',
        () =>
          new Promise((r) => {
            release = r;
          }),
      );
      const pending = core.execute('mcp.decide', { id: 'approval', approved: true, always: true });
      await vi.waitFor(() => expect(release).toBeTypeOf('function'));
      if (change === 'grant') core.store.remove('mcpGrants', server.id + '-' + agent.id);
      if (change === 'target')
        core.store.put('mcpTargets', { id: server.id + '-' + agent.id, accountId: 'two' });
      if (change === 'clear') core.store.remove('mcpTargets', server.id + '-' + agent.id);
      if (change === 'expiry')
        core.store.put('mcpAccounts', { id: 'one', serverId: server.id, expiresAt: 1 });
      release({ outcome: 'unchanged on network error' });
      await expect(pending).rejects.toThrow();
      expect(core.store.get<any>('mcpApprovals', 'approval').status).toBe('failed');
      expect(core.store.get<any>('mcpGrants', server.id + '-' + agent.id)?.tools || []).toEqual([]);
    }),
  );

it('reconciles stale runtime status on restart and blocks held direct side calls before spawn', () =>
  workspace(async (core) => {
    const provider = 'runner-restart';
    core.store.put('providers', {
      ...core.require<any>('providers', 'demo'),
      id: provider,
      kind: 'cli',
    });
    core.store.put('runners', {
      id: provider,
      name: 'Fixture',
      command: process.execPath,
      args: [],
      enabled: true,
      versionArgs: [],
      modelsArgs: [],
      models: [],
    });
    core.store.put('managedRuntimes', {
      id: provider,
      root: join(core.store.dir, 'missing'),
      pin: { version: '1', executable: 'missing', files: {} },
    });
    core.store.put('runnerStatus', { id: provider, state: 'active', installed: true });
    const runtime = new Runtime(core);
    registerRunner(core, new Secrets(core.store), runtime);
    try {
      expect(core.store.get<any>('runnerStatus', provider)).toMatchObject({
        state: 'failed',
        installed: false,
      });
      runtime.heldProviders.add(provider);
      const agent = await core.execute('agent.create', { name: 'Held fixture', provider });
      await expect(
        runtime.external!(agent, { id: 'side' } as any, () => {}, new AbortController().signal),
      ).rejects.toThrow('activation in progress');
    } finally {
      runtime.close();
      await runtime.settle();
    }
  }));
