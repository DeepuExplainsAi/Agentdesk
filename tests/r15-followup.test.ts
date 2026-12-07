import { expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Depth } from '../server/depth';
import { Secrets } from '../server/secrets';
import { registerRunner } from '../server/runner';
import { createHash } from 'node:crypto';
import { BrowserService } from '../server/browser';
import { actors } from '../server/request-context';
import { AccountRenewal } from '../server/account-renewal';
import { registerMcp } from '../server/mcp-client';
import { registerMcpOAuth } from '../server/mcp-oauth';
import { RuntimeReleaseManager } from '../server/runtime-release';
import { compactHistory, reservePeerContext } from '../server/compaction';
import { PublicError, ToollessUnsupportedError } from '../server/public-error';
import { deterministicRoute, mentionedMembers } from '../shared/channel-routing';
import type { Agent, Delivery, Message, Provider } from '../shared/types';

async function workspace(run: (core: Core) => Promise<void>) {
  const dir = mkdtempSync(join(tmpdir(), 'r15-followup-'));
  const core = new Core(new Store(dir));
  try {
    await run(core);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
async function members(core: Core) {
  const a = await core.execute('agent.create', { name: 'Ann' });
  const b = await core.execute('agent.create', { name: 'Bob' });
  const channel = await core.execute('channel.save', {
    name: 'Review fixture',
    agentIds: [a.id, b.id],
    leadId: a.id,
  });
  return { a, b, channel };
}
it('anchors bare addresses, preserves anywhere mentions and Unicode case-fold identity', () => {
  const members = [
    { id: 'a', name: 'Ann' },
    { id: 'b', name: 'Bob' },
    { id: 'g', name: 'ΑΣ' },
  ];
  expect(mentionedMembers('Use the heading Ann: findings', members)).toEqual([]);
  expect(mentionedMembers('Ann: findings', members)).toEqual(['a']);
  expect(mentionedMembers('Please @Ann inspect', members)).toEqual(['a']);
  expect(mentionedMembers('@ασ inspect', members)).toEqual(['g']);
  expect(
    deterministicRoute({
      text: 'Use the heading Ann: findings',
      replyAgentId: 'b',
      members,
      tasks: [],
      leadId: 'a',
    }),
  ).toEqual(['b']);
});
it('rejects a changed explicit recipient on legacy replay without duplicating work', () =>
  workspace(async (core) => {
    const { a, b, channel } = await members(core);
    const input = {
      agentId: a.id,
      conversationId: channel.id,
      text: 'legacy',
      clientMessageId: 'legacy',
    };
    const old = core.enqueue({ ...input, routedAgentId: a.id });
    await expect(core.execute('message.send', { ...input, recipientId: b.id })).rejects.toThrow(
      'another recipient',
    );
    expect((await core.execute('message.send', { ...input, recipientId: a.id })).id).toBe(old.id);
    expect(core.snapshot().deliveries).toHaveLength(1);
  }));
it('falls back to the lead only for a tool-less capability refusal, not provider failures', () =>
  workspace(async (core) => {
    const { a, channel } = await members(core);
    const runtime = new Runtime(core);
    const depth = new Depth(core, runtime);
    core.store.put('agents', { ...a, provider: 'fixture' });
    try {
      runtime.external = async () => {
        throw new ToollessUnsupportedError('not supported');
      };
      await expect(core.routeChannel!(channel, 'Investigate this')).resolves.toEqual([a.id]);
      runtime.external = async () => {
        throw new PublicError('Provider offline');
      };
      await expect(core.routeChannel!(channel, 'Investigate this')).rejects.toThrow(
        'Provider offline',
      );
    } finally {
      depth.close();
      runtime.close();
      await Promise.all([depth.settle(), runtime.settle()]);
    }
  }));
it('reserves peer context before history compaction and keeps the latest request', () =>
  workspace(async (core) => {
    const budget = 13952;
    const packet = 'p'.repeat(16000);
    const current = 'Current request';
    const context = reservePeerContext(packet, budget, current);
    const history: Message[] = Array.from({ length: 10 }, (_, i) => ({
      id: String(i),
      conversationId: 'chat',
      agentId: null,
      role: i === 9 ? 'user' : 'assistant',
      text: i === 9 ? current : 'h'.repeat(4500),
      status: 'complete',
      createdAt: i,
      pinned: false,
    }));
    const compacted = compactHistory(core, 'chat', history, context.historyBudget);
    expect(compacted.at(-1)!.text).toBe(current);
    expect(
      compacted.reduce((n, m) => n + Math.ceil(m.text.length / 4), 0) +
        Math.ceil(context.quoted.length / 4),
    ).toBeLessThanOrEqual(budget);
    const small = reservePeerContext(packet, 1024, current);
    expect(small.packet.length).toBeLessThan(packet.length);
    expect(small.historyBudget).toBeGreaterThan(Math.ceil(current.length / 4));
    const longRequest = 'r'.repeat(12000);
    const tight = reservePeerContext(packet, 6000, longRequest);
    const longHistory = history.map((message, index) => ({
      ...message,
      text: index === 9 ? longRequest : message.text,
    }));
    const kept = compactHistory(core, 'long-chat', longHistory, tight.historyBudget);
    expect(kept.at(-1)!.text).toBe(longRequest);
    expect(
      kept.reduce((sum, message) => sum + Math.ceil(message.text.length / 4), 0) +
        Math.ceil(tight.quoted.length / 4),
    ).toBeLessThanOrEqual(6000);
  }));
it('makes packet preparation errors terminal instead of repeatedly reselecting queued work', () =>
  workspace(async (core) => {
    const { a, channel } = await members(core);
    const runtime = new Runtime(core);
    const prepare = vi.spyOn(core, 'prepareChannelPacket').mockImplementation(() => {
      throw new PublicError('Packet fixture failure');
    });
    try {
      const d = await core.execute('message.send', {
        agentId: a.id,
        conversationId: channel.id,
        recipientId: a.id,
        text: 'Inspect',
        clientMessageId: 'packet-fail',
      });
      await vi.waitFor(() => expect(core.getDelivery(d.id).status).toBe('error'));
      await new Promise((r) => setTimeout(r, 30));
      expect(prepare).toHaveBeenCalledTimes(1);
      expect(
        core
          .snapshot()
          .messages.some((m) => m.status === 'error' && m.text.includes('Packet fixture failure')),
      ).toBe(true);
    } finally {
      runtime.close();
      await runtime.settle();
    }
  }));
it('keeps peer context eligible after failed startup and carries it through an explicit successful retry', () =>
  workspace(async (core) => {
    const { a, b, channel } = await members(core);
    core.store.put('providers', {
      ...core.require<Provider>('providers', 'demo'),
      id: 'fixture',
      kind: 'cli',
    });
    core.store.put('agents', { ...a, provider: 'fixture' });
    core.store.put('channelRequests', { id: 'old', sequence: 1 });
    core.store.put('channelRequests', { id: 'new', sequence: 2 });
    const peer = core.enqueue({
      agentId: b.id,
      routedAgentId: b.id,
      conversationId: channel.id,
      text: 'peer',
      clientMessageId: 'peer',
      channelRequestId: 'old',
    });
    core.delivery({ ...peer, status: 'complete' });
    core.message({
      id: 'peer-answer',
      agentId: b.id,
      deliveryId: peer.id,
      conversationId: channel.id,
      role: 'assistant',
      text: 'Never lose this context',
      status: 'complete',
      createdAt: 1,
      pinned: false,
    });
    const d = core.enqueue({
      agentId: a.id,
      routedAgentId: a.id,
      conversationId: channel.id,
      text: 'followup',
      clientMessageId: 'followup',
      channelRequestId: 'new',
    });
    const runtime = new Runtime(core);
    runtime.close();
    runtime.external = async () => {
      throw new PublicError('Startup failed');
    };
    try {
      await runtime.run(d, { ...a, provider: 'fixture' } as Agent, new AbortController().signal);
      expect(core.getDelivery(d.id).status).toBe('error');
      expect(core.store.get('channelCursors', channel.id + '-' + a.id)).toBeUndefined();
      expect(
        core.prepareChannelPacket({ ...d, id: 'later', packetPrepared: false }).packet,
      ).toContain('Never lose this context');
      const retry = await core.execute('delivery.retry', { id: d.id, clientMessageId: 'retry' });
      expect(retry.channelRequestId).toBe('new');
      expect(retry.packet).toContain('Never lose this context');
      runtime.external = async (_a, turn, delta) => {
        expect(turn.packet).toContain('Never lose this context');
        delta('Success');
      };
      await runtime.run(
        retry,
        { ...a, provider: 'fixture' } as Agent,
        new AbortController().signal,
      );
      expect(
        core.require<{ messageIds: string[] }>('channelCursors', channel.id + '-' + a.id)
          .messageIds,
      ).toContain('peer-answer');
    } finally {
      await runtime.settle();
    }
  }));
for (const failure of ['start', 'finish'])
  it('does not let optional runner trace ' + failure + ' failure replace the answer', () =>
    workspace(async (core) => {
      const runtime = new Runtime(core);
      registerRunner(core, new Secrets(core.store), runtime);
      const provider = await core.execute('runner.save', {
        name: 'Trace failure fixture',
        command: process.execPath,
        args: [resolve('tests/fixtures/runner-events.mjs')],
        models: ['fixture'],
      });
      const a = await core.execute('agent.create', {
        name: 'Trace failure',
        provider: provider.id,
        model: 'fixture',
      });
      const persist = core.delivery.bind(core);
      const injected = vi.spyOn(core, 'delivery').mockImplementation((d: Delivery) => {
        if (
          d.workSteps?.length &&
          (failure === 'start'
            ? d.workSteps.some((s) => s.outcome === 'running')
            : d.workSteps.some((s) => s.outcome !== 'running'))
        )
          throw new Error('Trace storage fixture');
        return persist(d);
      });
      try {
        const d = await core.execute('message.send', {
          agentId: a.id,
          text: 'tools',
          clientMessageId: 'trace-' + failure,
        });
        await vi.waitFor(() => expect(core.getDelivery(d.id).status).toBe('complete'));
        expect(
          core
            .snapshot()
            .messages.some((m) => m.role === 'assistant' && m.text === 'Fixture response'),
        ).toBe(true);
      } finally {
        injected.mockRestore();
        runtime.close();
        await runtime.settle();
      }
    }),
  );
it('clears an unpublished first managed pointer if active-status publication fails', () =>
  workspace(async (core) => {
    const root = core.store.dir;
    const bytes = 'fixture';
    writeFileSync(join(root, 'launcher'), bytes);
    const pin = {
      version: '1',
      executable: 'launcher',
      files: { launcher: createHash('sha256').update(bytes).digest('hex') },
    };
    let pointer: unknown;
    const save = vi.fn((_id: string, value: unknown) => {
      pointer = value;
    });
    const manager = new RuntimeReleaseManager({
      active: () => undefined,
      blocked: () => [],
      save,
      hold: () => {},
      idle: async () => {},
      state: (_id, state) => {
        if (state === 'active') throw new Error('Status fixture failure');
      },
    });
    await expect(
      manager.activate(
        'fixture',
        async () => ({ root, pin }),
        async () => {},
      ),
    ).rejects.toThrow('Status fixture failure');
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[0][1]).toMatchObject({ root, pin });
    expect(pointer).toBeUndefined();
    expect(save).toHaveBeenLastCalledWith('fixture', undefined);
  }));
it('reconciles interrupted first-install status without a managed pointer', () =>
  workspace(async (core) => {
    core.store.put('runnerStatus', { id: 'interrupted', state: 'downloading', installed: false });
    const runtime = new Runtime(core);
    registerRunner(core, new Secrets(core.store), runtime);
    try {
      expect(core.require<{ state: string }>('runnerStatus', 'interrupted').state).toBe('failed');
    } finally {
      runtime.close();
      await runtime.settle();
    }
  }));
it('does not click consent during a secure-capture race and read-only focus does not take control', () =>
  workspace(async (core) => {
    const browser = new BrowserService(core);
    try {
      const a = await core.execute('agent.create', { name: 'Browser race' });
      const tab = await core.execute('browser.open', { agentId: a.id });
      const page = await browser.page(tab.id);
      await page.setContent(
        `<section role="dialog" aria-label="Cookie consent"><h2>Cookie privacy</h2><button onclick="document.body.dataset.clicked='yes'">Reject all</button></section>`,
      );
      await actors.run(
        {
          id: 'viewer',
          email: 'viewer@example.test',
          role: 'read-only',
          agentIds: [a.id],
          agentAccess: {},
        },
        () => core.execute('browser.focus', { id: tab.id }),
      );
      expect(browser.humanUse.has(tab.id)).toBe(false);
      const lookup = vi.spyOn(browser, 'page').mockImplementationOnce(async () => {
        browser.captureEpoch.set(tab.id, 1);
        browser.captureProtected.add(tab.id);
        return page;
      });
      await expect(core.execute('browser.snapshot', { id: tab.id })).rejects.toThrow(
        'Capture invalidated',
      );
      expect(await page.locator('body').getAttribute('data-clicked')).toBeNull();
      lookup.mockRestore();
      browser.captureProtected.delete(tab.id);
      await core.execute('browser.snapshot', { id: tab.id });
      expect(await page.locator('body').getAttribute('data-clicked')).toBe('yes');
    } finally {
      await browser.close();
    }
  }));
it('rejects an in-flight approval as soon as account sign-out starts, before remote revocation completes', () =>
  workspace(async (core) => {
    const secrets = new Secrets(core.store);
    registerMcp(core, secrets);
    registerMcpOAuth(core, secrets);
    const server = await core.execute('mcp.save', {
      name: 'Signout fixture',
      executable: process.execPath,
      args: [resolve('tests/fixtures/mcp-server.mjs')],
      enabled: true,
    });
    core.store.put('mcpAccounts', { id: 'account', serverId: server.id });
    core.store.put('mcpApprovals', {
      id: 'approval',
      serverId: server.id,
      accountId: 'account',
      targetAccountId: null,
      status: 'pending',
      tool: 'echo',
      args: {},
    });
    let renew!: () => void, revoke!: () => void;
    let revoking = false;
    core.handlers.set('mcp.renew', async () => {
      await new Promise<void>((r) => {
        renew = r;
      });
      return {};
    });
    const hold = vi.spyOn(AccountRenewal.prototype, 'revoke').mockImplementation(async () => {
      revoking = true;
      await new Promise<void>((r) => {
        revoke = r;
      });
    });
    const approval = core.execute('mcp.decide', { id: 'approval', approved: true });
    const observed = approval.catch((error) => error);
    await vi.waitFor(() => expect(renew).toBeTypeOf('function'));
    const deleting = core.execute('mcp.accountdelete', { id: 'account' });
    try {
      await vi.waitFor(() => expect(revoking).toBe(true));
      renew();
      expect((await observed).message).toContain('expired or unavailable');
      expect(core.require<{ status: string }>('mcpApprovals', 'approval').status).toBe('failed');
    } finally {
      revoke();
      await deleting;
      hold.mockRestore();
    }
  }));
it('preserves legacy no-agent account approvals without inventing a member target', () =>
  workspace(async (core) => {
    const secrets = new Secrets(core.store);
    registerMcp(core, secrets);
    core.handlers.set('mcp.renew', () => ({}));
    const server = await core.execute('mcp.save', {
      name: 'Legacy approval',
      executable: process.execPath,
      args: [resolve('tests/fixtures/mcp-server.mjs')],
      enabled: true,
    });
    core.store.put('mcpAccounts', { id: 'account', serverId: server.id });
    secrets.set('mcp-account-account', 'local-fixture');
    core.store.put('mcpApprovals', {
      id: 'approval',
      serverId: server.id,
      accountId: 'account',
      status: 'pending',
      tool: 'echo',
      args: { text: 'approved' },
    });
    await expect(
      core.execute('mcp.decide', { id: 'approval', approved: true }),
    ).resolves.toBeDefined();
    expect(core.require<{ status: string }>('mcpApprovals', 'approval').status).toBe('done');
  }));
