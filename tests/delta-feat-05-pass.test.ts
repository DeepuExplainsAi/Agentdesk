import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { applySideThreadRetention, defaultRetentionPolicy } from '../server/data-retention';

// 0.96.7 delta (DLT-FEAT-05): the side-thread pass archives threads idle for archiveDays and deletes them
// (with their messages) after deleteDays. Disabled by default. A thread with queued or running work is kept.
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 3);

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'ad-retention-pass-'));
  const core = new Core(new Store(dir));
  const agent = { id: 'agent-r', name: 'Retention agent', provider: 'demo', model: 'demo-v1' };
  core.store.put('agents', agent as any);
  const thread = (id: string, createdAt: number) => core.store.put('threads', { id, agentId: agent.id, name: id, archived: false, createdAt } as any);
  const message = (id: string, conversationId: string, createdAt: number) =>
    core.message({ id, conversationId, createdAt, role: 'user', text: 'hello', status: 'complete', agentId: agent.id } as any);
  return { core, dir, thread, message, agent };
}

it('disabled by default: nothing is archived or deleted', () => {
  const { core, dir, thread, message } = fixture();
  try {
    thread('t-old', NOW - 60 * DAY);
    message('m-old', 't-old', NOW - 60 * DAY);
    const out = applySideThreadRetention(core, defaultRetentionPolicy(), NOW);
    expect(out).toEqual({ archived: [], deleted: [], kept: 0 });
    expect(core.store.get<any>('threads', 't-old').archived).toBe(false);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('archives an idle side thread after 14 days and keeps its messages; deletes after 30 days with messages', () => {
  const { core, dir, thread, message } = fixture();
  try {
    thread('t-archive', NOW - 20 * DAY);
    message('m-a', 't-archive', NOW - 20 * DAY);
    thread('t-delete', NOW - 45 * DAY);
    message('m-d', 't-delete', NOW - 45 * DAY);
    thread('t-fresh', NOW - 2 * DAY);
    message('m-f', 't-fresh', NOW - 2 * DAY);
    const policy = { ...defaultRetentionPolicy(), enabled: true };
    const out = applySideThreadRetention(core, policy, NOW);
    expect(out.archived).toEqual(['t-archive']);
    expect(out.deleted).toEqual(['t-delete']);
    expect(out.kept).toBe(1);
    expect(core.store.get<any>('threads', 't-archive').archived).toBe(true);
    expect((core.store.db.prepare('SELECT COUNT(*) AS n FROM messages WHERE conversation_id=?').get('t-archive') as any).n).toBe(1);
    expect(core.store.get<any>('threads', 't-delete')).toBeUndefined();
    expect((core.store.db.prepare('SELECT COUNT(*) AS n FROM messages WHERE conversation_id=?').get('t-delete') as any).n).toBe(0);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a side thread with queued work is kept even when it is past the delete window', () => {
  const { core, dir, thread, message, agent } = fixture();
  try {
    thread('t-busy', NOW - 60 * DAY);
    message('m-b', 't-busy', NOW - 60 * DAY);
    core.store.put('deliveries', {
      id: 'd-busy', agentId: agent.id, conversationId: 't-busy', text: 'pending', status: 'queued', createdAt: NOW - 60 * DAY, queueOrder: 1, lane: 'human', clientMessageId: 'cm-busy',
    } as any);
    const out = applySideThreadRetention(core, { ...defaultRetentionPolicy(), enabled: true }, NOW);
    expect(out.deleted).toEqual([]);
    expect(out.kept).toBe(1);
    expect(core.store.get<any>('threads', 't-busy')).toBeTruthy();
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
