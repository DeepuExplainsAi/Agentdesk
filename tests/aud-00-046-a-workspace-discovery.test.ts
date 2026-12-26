import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findExistingWorkspaces } from '../server/workspace-discovery';

// Spec file 00 row 90 (welcome back): offers re-connection to previously created local workspaces found on disk.
// A workspace is a folder that holds an agentdesk.db file. Results are newest first.
let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ad-ws-'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function workspace(name: string, mtimeSeconds: number): string {
  const dir = join(root, name);
  mkdirSync(dir);
  writeFileSync(join(dir, 'agentdesk.db'), '');
  utimesSync(join(dir, 'agentdesk.db'), mtimeSeconds, mtimeSeconds);
  return dir;
}

it('lists folders that hold an agentdesk.db file, newest first', () => {
  const older = workspace('alpha', 1_700_000_000);
  const newer = workspace('beta', 1_800_000_000);
  const found = findExistingWorkspaces([root]);
  expect(found.map((w) => w.path)).toEqual([newer, older]);
  expect(found[0]).toMatchObject({ name: 'beta', lastUsedAt: 1_800_000_000_000 });
});

it('skips folders without a database file and a database that is a directory', () => {
  mkdirSync(join(root, 'empty'));
  mkdirSync(join(root, 'fake'));
  mkdirSync(join(root, 'fake', 'agentdesk.db'));
  workspace('real', 1_750_000_000);
  expect(findExistingWorkspaces([root]).map((w) => w.name)).toEqual(['real']);
});

it('returns an empty list for a root that does not exist', () => {
  expect(findExistingWorkspaces([join(root, 'missing')])).toEqual([]);
});

it('combines roots and drops duplicate paths', () => {
  const dir = workspace('gamma', 1_760_000_000);
  expect(findExistingWorkspaces([root, root]).map((w) => w.path)).toEqual([dir]);
});
