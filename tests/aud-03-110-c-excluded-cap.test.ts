import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { loadAgentConfinement, saveAgentConfinement, MAX_EXCLUDED_SUBFOLDERS } from '../server/agent-confinement';

// Spec file 04 (Excluded Folders Blacklist, AUD-03-110-C): up to 32 protected subfolders per agent.
const fresh = () => new Store(mkdtempSync(join(tmpdir(), 'ad-110c-')));
const base = {
  workspacePath: '/srv/agents/ada',
  sharedRoot: null,
  extraFolders: [],
  excludedSubfolders: [] as string[],
  workspaceOnly: false,
};

it('the excluded subfolders are capped at 32', () => {
  expect(MAX_EXCLUDED_SUBFOLDERS).toBe(32);
  const store = fresh();
  const many = Array.from({ length: 33 }, (_, i) => `private-${i}`);
  expect(() => saveAgentConfinement(store, 'ada', { ...base, excludedSubfolders: many })).toThrow(/32/);
  saveAgentConfinement(store, 'ada', { ...base, excludedSubfolders: many.slice(0, 32) });
  expect(loadAgentConfinement(store, 'ada')?.excludedSubfolders).toHaveLength(32);
});
