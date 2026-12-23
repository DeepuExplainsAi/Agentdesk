import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
let core: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-test-'));
  core = new Core(new Store(dir));
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});
describe('core', () => {
  it('starts empty with privacy-first defaults', () => {
    expect(core.snapshot().agents).toEqual([]);
    expect(core.snapshot().settings.analytics).toBe(false);
  });
  it('creates a persistent agent and private workspace', async () => {
    const a = await core.execute('agent.create', { name: 'Ada' });
    expect(a.provider).toBe('demo');
    expect(existsSync(join(dir, 'Agents', a.id))).toBe(true);
    core.store.close();
    core = new Core(new Store(dir));
    expect(core.snapshot().agents[0].name).toBe('Ada');
  });
  it('updates, duplicates, and deletes agents', async () => {
    const a = await core.execute('agent.create', { name: 'Ada' });
    await core.execute('agent.update', { id: a.id, title: 'Research' });
    expect(core.snapshot().agents[0].title).toBe('Research');
    const b = await core.execute('agent.duplicate', { id: a.id });
    expect(b.id).not.toBe(a.id);
    await core.execute('agent.delete', { id: a.id });
    expect(core.snapshot().agents).toHaveLength(1);
  });
  it('partial updates do not reset stored defaults', async () => {
    const a = await core.execute('agent.create', {
      name: 'Ada',
      title: 'Research',
      instructions: 'Be careful',
      hue: 150,
      pinned: true,
    });
    await core.execute('agent.update', { id: a.id, unread: false });
    const updated = core.snapshot().agents[0];
    expect(updated.title).toBe('Research');
    expect(updated.instructions).toBe('Be careful');
    expect(updated.hue).toBe(150);
    expect(updated.pinned).toBe(true);
  });
  it('rejects malformed input and unknown commands', async () => {
    await expect(core.execute('agent.create', { name: '' })).rejects.toThrow();
    await expect(core.execute('agent.delete', { id: '../../etc' })).rejects.toThrow();
    await expect(core.execute('bad', {})).rejects.toThrow();
  });
  it('migrations are idempotent and WAL is active', () => {
    expect(core.store.db.prepare('PRAGMA journal_mode').get()?.journal_mode).toBe('wal');
    expect(core.store.db.prepare('SELECT * FROM migrations').all()).toHaveLength(31);
  });
});
