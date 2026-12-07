import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import * as library from '../shared/library';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerWebFeatures } from '../server/web-features';
import { workspaceBackup, restoreWorkspace } from '../server/backup';

it('filters file names and folders with stable, non-mutating name/date sorts', () => {
  const rows = [
    { messageId: 'b', index: 0, name: 'Beta.txt', folder: 'Work', createdAt: 2, updatedAt: 5 },
    { messageId: 'a', index: 0, name: 'Alpha.txt', folder: '', createdAt: 1, updatedAt: 3 },
    { messageId: 'c', index: 0, name: 'Beta.txt', folder: 'Work', createdAt: 2, updatedAt: 5 },
  ] as library.LibraryFile[];
  expect(library.visibleLibraryFiles(rows, ' wOrK ', 'name').map((row) => row.messageId)).toEqual([
    'b',
    'c',
  ]);
  expect(library.visibleLibraryFiles(rows, 'alpha', 'updated').map((row) => row.messageId)).toEqual(
    ['a'],
  );
  expect(library.visibleLibraryFiles(rows, '', 'updated').map((row) => row.messageId)).toEqual([
    'b',
    'c',
    'a',
  ]);
  expect(library.visibleLibraryFiles(rows, '', 'name').map((row) => row.messageId)).toEqual([
    'a',
    'b',
    'c',
  ]);
  expect(rows[0].messageId).toBe('b');
});

it('retains actual attachment metadata and folder assignments across restart and validated backup', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-library-'));
  let core = new Core(new Store(dir));
  registerWebFeatures(core, new Secrets(core.store));
  const target = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-library-restore-'))));
  registerWebFeatures(target, new Secrets(target.store));
  try {
    const agent = await core.execute('agent.create', { name: 'File worker' });
    const peer = await core.execute('agent.create', { name: 'Peer files' });
    const add = (id: string, agentId: string, role: 'user' | 'assistant', createdAt: number) =>
      core.message({
        id,
        agentId,
        conversationId: agentId,
        role,
        createdAt,
        text: 'Stored attachment',
        status: 'complete',
        pinned: false,
        attachments: [{ name: id + '.txt', size: 3, content: 'data:text/plain;base64,YWJj' }],
      });
    add('uploaded-file', agent.id, 'user', Date.now());
    add('generated-file', agent.id, 'assistant', Date.now() - 8 * 86400000);
    add('peer-file', peer.id, 'user', Date.now());
    await core.execute('library.folder', {
      messageId: 'uploaded-file',
      index: 0,
      folder: ' Work ',
    });
    const rows = await core.execute('library.list', { agentId: agent.id });
    expect(rows).toHaveLength(2);
    expect(
      rows.find((row: library.LibraryFile) => row.messageId === 'uploaded-file'),
    ).toMatchObject({
      folder: 'Work',
      size: 3,
      kind: 'text/plain',
      source: 'user',
      updatedAt: expect.any(Number),
    });
    expect(
      rows.find((row: library.LibraryFile) => row.messageId === 'generated-file'),
    ).toMatchObject({ source: 'assistant', kind: 'text/plain' });
    expect(await core.execute('library.list', { agentId: agent.id, recent: true })).toHaveLength(1);
    expect(
      await core.execute('library.list', { agentId: agent.id, folder: '__unfiled__' }),
    ).toHaveLength(1);
    const backup = workspaceBackup(core);
    restoreWorkspace(target, backup);
    expect(
      await target.execute('library.list', { agentId: agent.id, folder: 'Work' }),
    ).toHaveLength(1);
    core.store.close();
    core = new Core(new Store(dir));
    registerWebFeatures(core, new Secrets(core.store));
    expect(await core.execute('library.list', { folder: 'Work' })).toHaveLength(1);
    await expect(
      core.execute('library.folder', {
        messageId: 'uploaded-file',
        index: 0,
        folder: '__unfiled__',
      }),
    ).rejects.toThrow();
    await expect(
      core.execute('library.folder', { messageId: 'uploaded-file', index: 2, folder: 'Work' }),
    ).rejects.toThrow('File not found');
  } finally {
    core.store.close();
    target.store.close();
  }
});

it('refuses orphan folder backup records atomically and accepts older backups without folder assignments', () => {
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-library-corrupt-'))));
  const target = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-library-legacy-'))));
  try {
    const invalid = workspaceBackup(core);
    invalid.data.fileFolders = [{ id: 'missing-message-0', folder: 'Work' }];
    invalid.sha256 = createHash('sha256').update(JSON.stringify(invalid.data)).digest('hex');
    expect(() => restoreWorkspace(target, invalid)).toThrow();
    expect(target.store.all('fileFolders')).toEqual([]);
    const older = workspaceBackup(core);
    delete older.data.fileFolders;
    older.sha256 = createHash('sha256').update(JSON.stringify(older.data)).digest('hex');
    expect(() => restoreWorkspace(target, older)).not.toThrow();
  } finally {
    core.store.close();
    target.store.close();
  }
});

it('exports only retained attachment folder references without altering legacy virtual names', async () => {
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-library-retained-'))));
  const target = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-library-retained-restore-'))));
  try {
    const agent = await core.execute('agent.create', { name: 'Retained files' });
    core.message({
      id: 'retained-file',
      agentId: agent.id,
      conversationId: agent.id,
      role: 'user',
      text: '',
      status: 'complete',
      pinned: false,
      createdAt: Date.now(),
      attachments: [{ name: 'file.txt', size: 3, content: 'data:text/plain;base64,YWJj' }],
    });
    core.store.put('fileFolders', { id: 'retained-file-0', folder: ' Work ' });
    core.store.put('fileFolders', { id: 'removed-message-0', folder: 'Old work' });
    const backup = workspaceBackup(core);
    expect(backup.data.fileFolders).toEqual([{ id: 'retained-file-0', folder: ' Work ' }]);
    restoreWorkspace(target, backup);
    expect(target.store.all('fileFolders')).toEqual([{ id: 'retained-file-0', folder: ' Work ' }]);
  } finally {
    core.store.close();
    target.store.close();
  }
});
