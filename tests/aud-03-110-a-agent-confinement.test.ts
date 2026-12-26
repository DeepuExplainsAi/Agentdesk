import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { loadAgentConfinement, saveAgentConfinement, MAX_EXTRA_FOLDERS } from '../server/agent-confinement';

// Spec file 03 row 110 (AUD-03-110), slice A: the filesystem confinement settings of one agent. Private workspace path,
// shared root, up to 32 authorized extra folders, excluded subfolders, and the workspace-only toggle. The spec gives no
// default for the toggle, so it starts off (decision recorded in the module).
const fresh = () => new Store(mkdtempSync(join(tmpdir(), 'ad-110a-')));
const base = {
  workspacePath: '/srv/agents/ada',
  sharedRoot: null,
  extraFolders: ['/srv/shared/docs'],
  excludedSubfolders: ['secrets'],
  workspaceOnly: false,
};

it('the authorized extra folders are capped at 32', () => {
  expect(MAX_EXTRA_FOLDERS).toBe(32);
  const store = fresh();
  const many = Array.from({ length: 33 }, (_, i) => `/srv/extra/${i}`);
  expect(() => saveAgentConfinement(store, 'ada', { ...base, extraFolders: many })).toThrow(/32/);
  saveAgentConfinement(store, 'ada', { ...base, extraFolders: many.slice(0, 32) });
  expect(loadAgentConfinement(store, 'ada')?.extraFolders).toHaveLength(32);
});

it('paths must be absolute and free of parent segments; excluded subfolders must be relative', () => {
  const store = fresh();
  expect(() => saveAgentConfinement(store, 'ada', { ...base, workspacePath: 'relative/path' })).toThrow(/absolute/);
  expect(() => saveAgentConfinement(store, 'ada', { ...base, extraFolders: ['/srv/../etc'] })).toThrow(/parent/);
  expect(() => saveAgentConfinement(store, 'ada', { ...base, excludedSubfolders: ['/abs'] })).toThrow(/relative/);
  expect(() => saveAgentConfinement(store, 'ada', { ...base, extraFolders: ['/a', '/a'] })).toThrow(/duplicate/);
});

it('the workspace-only toggle defaults to off; a saved record is read back in full', () => {
  const store = fresh();
  saveAgentConfinement(store, 'ada', base);
  expect(loadAgentConfinement(store, 'ada')).toEqual({ agentId: 'ada', ...base });
  expect(loadAgentConfinement(store, 'missing')).toBeUndefined();
  // A record saved without the toggle reads back with it off (the default).
  const { workspaceOnly: _omit, ...withoutToggle } = base;
  saveAgentConfinement(store, 'bob', withoutToggle as any);
  expect(loadAgentConfinement(store, 'bob')?.workspaceOnly).toBe(false);
});
