import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Depth } from '../server/depth';

it('answers about the selected thread without reading the main or sibling chat or adding messages', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-side-scope-'));
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  const depth = new Depth(core, runtime);
  try {
    const agent = await core.execute('agent.create', { name: 'Scope', provider: 'demo' });
    const thread = await core.execute('thread.create', { agentId: agent.id, name: 'Chosen' });
    const sibling = await core.execute('thread.create', { agentId: agent.id, name: 'Other' });
    for (const [conversationId, text] of [
      [agent.id, 'MAIN-PRIVATE'],
      [thread.id, 'CHOSEN-ONLY'],
      [sibling.id, 'SIBLING-PRIVATE'],
    ]) {
      const message = {
        id: 'message-' + conversationId,
        conversationId,
        agentId: agent.id,
        role: 'user',
        text,
        status: 'complete',
        createdAt: Date.now(),
        pinned: false,
      };
      core.store.db
        .prepare('INSERT INTO messages VALUES(?,?,?,?)')
        .run(message.id, conversationId, message.createdAt, JSON.stringify(message));
    }
    let prompt = '';
    depth.ask = async (_agentId, input) => {
      prompt = input;
      return 'Scoped answer';
    };
    const before = core.snapshot().messages;
    const result = await core.execute('agent.question', {
      agentId: agent.id,
      conversationId: thread.id,
      text: 'What happened here?',
    });
    expect(prompt).toContain('CHOSEN-ONLY');
    expect(prompt).not.toContain('MAIN-PRIVATE');
    expect(prompt).not.toContain('SIBLING-PRIVATE');
    expect(result.text).toBe('Scoped answer');
    expect(core.snapshot().messages).toEqual(before);
    depth.ask = async () => '   ';
    await expect(
      core.execute('agent.question', { agentId: agent.id, text: 'Empty provider answer' }),
    ).rejects.toThrow('No side answer');
    expect((await core.execute('agent.sideQuestions', { agentId: agent.id }))[0].status).toBe(
      'error',
    );
  } finally {
    depth.close();
    runtime.close();
    await Promise.all([depth.settle(), runtime.settle()]);
    core.store.close();
  }
});

it('persists scoped overview and errors, recovers interrupted calls, validates restore and keeps deliveries tool-free', async () => {
  const { workspaceBackup, restoreWorkspace } = await import('../server/backup');
  const { createHash } = await import('node:crypto');
  const dir = mkdtempSync(join(tmpdir(), 'ad-side-durable-'));
  let core = new Core(new Store(dir));
  let runtime = new Runtime(core);
  let depth = new Depth(core, runtime);
  const restored = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-side-restore-'))));
  try {
    const agent = await core.execute('agent.create', { name: 'No tools', provider: 'demo' });
    core.store.put('agents', { ...agent, provider: 'fixture' });
    const thread = await core.execute('thread.create', {
      agentId: agent.id,
      name: 'Private thread',
    });
    let prompt = '';
    runtime.external = async (_agent, delivery, delta) => {
      expect(delivery.noTools).toBe(true);
      expect(core.snapshot().deliveries.some((row) => row.id === delivery.id)).toBe(false);
      prompt = delivery.text;
      delta('Decisions and next steps from this chat');
    };
    await core.execute('agent.question', {
      agentId: agent.id,
      conversationId: thread.id,
      kind: 'overview',
      text: 'Overview',
    });
    expect(prompt).toContain('Distinguish facts from assumptions');
    const rows = await core.execute('agent.sideQuestions', {
      agentId: agent.id,
      conversationId: thread.id,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      status: 'complete',
      result: 'Decisions and next steps from this chat',
    });
    expect(await core.execute('agent.sideQuestions', { agentId: agent.id })).toEqual([]);
    runtime.external = async () => {
      throw new Error('PRIVATE-PROVIDER-DETAIL');
    };
    await expect(
      core.execute('agent.question', { agentId: agent.id, text: 'Try failing' }),
    ).rejects.toThrow();
    expect(
      JSON.stringify(await core.execute('agent.sideQuestions', { agentId: agent.id })),
    ).not.toContain('PRIVATE-PROVIDER-DETAIL');
    core.store.put('sideQuestions', {
      ...rows[0],
      id: 'interrupted',
      status: 'running',
      result: undefined,
    });
    depth.close();
    runtime.close();
    await Promise.all([depth.settle(), runtime.settle()]);
    core.store.close();
    core = new Core(new Store(dir));
    runtime = new Runtime(core);
    depth = new Depth(core, runtime);
    const after = await core.execute('agent.sideQuestions', {
      agentId: agent.id,
      conversationId: thread.id,
    });
    expect(after.find((row: any) => row.id === 'interrupted')).toMatchObject({
      status: 'error',
      result: 'Interrupted. Ask again to retry.',
    });
    const backup = workspaceBackup(core);
    restoreWorkspace(restored, backup);
    expect(restored.store.all('sideQuestions')).toEqual(core.store.all('sideQuestions'));
    const { sideQuestionSchema } = await import('../shared/side-question');
    expect(sideQuestionSchema.safeParse({ ...after[0], result: undefined }).success).toBe(false);
    const invalid = structuredClone(backup);
    invalid.data.sideQuestions[0].conversationId = 'missing-chat';
    invalid.sha256 = createHash('sha256').update(JSON.stringify(invalid.data)).digest('hex');
    const empty = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-side-invalid-'))));
    try {
      expect(() => restoreWorkspace(empty, invalid)).toThrow('side question conversation');
      expect(empty.snapshot().agents).toHaveLength(0);
    } finally {
      empty.store.close();
    }
    expect(core.snapshot().messages).toHaveLength(0);
    expect(core.snapshot().deliveries).toHaveLength(0);
  } finally {
    depth.close();
    runtime.close();
    await Promise.all([depth.settle(), runtime.settle()]);
    core.store.close();
    restored.store.close();
  }
});

it('rejects mismatched scopes and rechecks retired conversations before exposing an answer', async () => {
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-side-retire-'))));
  const runtime = new Runtime(core);
  const depth = new Depth(core, runtime);
  try {
    const agent = await core.execute('agent.create', { name: 'Owner A' });
    const other = await core.execute('agent.create', { name: 'Owner B' });
    const thread = await core.execute('thread.create', { agentId: other.id, name: 'Other scope' });
    await expect(
      core.execute('agent.question', {
        agentId: agent.id,
        conversationId: thread.id,
        text: 'Leak?',
      }),
    ).rejects.toThrow('does not belong');
    await expect(
      core.execute('agent.sideQuestions', { agentId: agent.id, conversationId: thread.id }),
    ).rejects.toThrow('does not belong');
    expect(core.store.all('sideQuestions')).toHaveLength(0);
    depth.ask = async () => {
      core.store.put('threads', { ...thread, agentId: agent.id });
      return 'Stale private answer';
    };
    await expect(
      core.execute('agent.question', {
        agentId: other.id,
        conversationId: thread.id,
        text: 'Moved while answering',
      }),
    ).rejects.toThrow('does not belong');
    expect(JSON.stringify(core.store.all('sideQuestions'))).not.toContain('Stale private answer');
  } finally {
    depth.close();
    runtime.close();
    await Promise.all([depth.settle(), runtime.settle()]);
    core.store.close();
  }
});

it('allows scoped chat grants, lists for viewers, denies hidden chats and reauthorizes pending answers', async () => {
  const { Auth } = await import('../server/auth');
  const { actors } = await import('../server/request-context');
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-side-auth-'))));
  const runtime = new Runtime(core);
  const depth = new Depth(core, runtime);
  try {
    const auth = new Auth(core, 'local');
    const agent = await core.execute('agent.create', { name: 'Granted' });
    const hidden = await core.execute('agent.create', { name: 'Hidden' });
    const thread = await core.execute('thread.create', { agentId: hidden.id, name: 'Hidden chat' });
    const member = {
      id: 'member',
      email: 'member@example.test',
      role: 'member' as const,
      agentIds: [agent.id],
    };
    expect(() =>
      auth.authorize(member, 'agent.question', { agentId: agent.id, text: 'Hi' }),
    ).not.toThrow();
    expect(() => auth.authorize(member, 'agent.sideQuestions', { agentId: hidden.id })).toThrow();
    expect(() =>
      auth.authorize(member, 'agent.question', {
        agentId: agent.id,
        conversationId: thread.id,
        text: 'Leak?',
      }),
    ).toThrow();
    const viewer = { ...member, role: 'read-only' as const };
    expect(() =>
      auth.authorize(viewer, 'agent.sideQuestions', { agentId: agent.id }),
    ).not.toThrow();
    expect(() =>
      auth.authorize(viewer, 'agent.question', { agentId: agent.id, text: 'Hi' }),
    ).toThrow();
    core.authorizeQueued = () => {
      throw new Error('Grant revoked');
    };
    depth.ask = async () => 'Revoked private result';
    await expect(
      actors.run(member, () =>
        core.execute('agent.question', { agentId: agent.id, text: 'Pending' }),
      ),
    ).rejects.toThrow('Grant revoked');
    expect(JSON.stringify(core.store.all('sideQuestions'))).not.toContain('Revoked private result');
  } finally {
    depth.close();
    runtime.close();
    await Promise.all([depth.settle(), runtime.settle()]);
    core.store.close();
  }
});

it('preserves durable side-answer references when destructive scope edits are requested', async () => {
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-side-references-'))));
  const runtime = new Runtime(core);
  const depth = new Depth(core, runtime);
  try {
    const agent = await core.execute('agent.create', { name: 'Retained answers' });
    const peer = await core.execute('agent.create', { name: 'Peer' });
    const thread = await core.execute('thread.create', { agentId: agent.id, name: 'Durable' });
    const channel = await core.execute('channel.save', {
      name: 'Shared',
      agentIds: [agent.id, peer.id],
      leadId: peer.id,
    });
    depth.ask = async () => 'A retained side answer';
    await core.execute('agent.question', {
      agentId: agent.id,
      conversationId: thread.id,
      text: 'Remember this',
    });
    await core.execute('agent.question', {
      agentId: agent.id,
      conversationId: channel.id,
      text: 'Shared context',
    });
    await expect(core.execute('thread.delete', { id: thread.id })).rejects.toThrow('side answers');
    await expect(core.execute('agent.delete', { id: agent.id })).rejects.toThrow('side answers');
    await expect(
      core.execute('channel.save', {
        id: channel.id,
        name: 'Shared',
        agentIds: [peer.id],
        leadId: peer.id,
      }),
    ).rejects.toThrow('side answers');
    await core.execute('thread.update', { id: thread.id, archived: true });
    await core.execute('channel.archive', { id: channel.id, archived: true });
    expect(core.store.all('sideQuestions')).toHaveLength(2);
    expect(core.store.get('threads', thread.id)).toBeTruthy();
    const { workspaceBackup, restoreWorkspace } = await import('../server/backup');
    const restored = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-side-reference-restore-'))));
    try {
      restoreWorkspace(restored, workspaceBackup(core));
      expect(restored.store.all('sideQuestions')).toHaveLength(2);
    } finally {
      restored.store.close();
    }
  } finally {
    depth.close();
    runtime.close();
    await Promise.all([depth.settle(), runtime.settle()]);
    core.store.close();
  }
});
