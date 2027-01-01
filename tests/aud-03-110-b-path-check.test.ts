import { it, expect } from 'vitest';
import { checkAgentPath, type AgentConfinement } from '../server/agent-confinement';

// Spec file 03 row 110 (AUD-03-110-B): a path check over an agent's confinement record. A path is allowed when it sits inside
// the workspace, the shared root, or an extra folder; the workspace-only toggle limits the roots to the workspace; excluded
// subfolders are refused everywhere; relative paths and parent segments are refused. This is a logical check, not OS confinement.
const base: AgentConfinement = {
  workspacePath: '/srv/ws',
  sharedRoot: '/srv/shared',
  extraFolders: ['/data/extra'],
  excludedSubfolders: ['/srv/ws/secret'],
  workspaceOnly: false,
};

it('allows a path inside the workspace', () => {
  expect(checkAgentPath(base, '/srv/ws/notes/a.txt')).toEqual({ allowed: true, root: '/srv/ws' });
  expect(checkAgentPath(base, '/srv/ws').allowed).toBe(true);
});

it('allows the shared root and an extra folder when workspace-only is off', () => {
  expect(checkAgentPath(base, '/srv/shared/doc.md').allowed).toBe(true);
  expect(checkAgentPath(base, '/data/extra/x').allowed).toBe(true);
});

it('limits the roots to the workspace when workspace-only is on', () => {
  const strict = { ...base, workspaceOnly: true };
  expect(checkAgentPath(strict, '/srv/ws/a').allowed).toBe(true);
  expect(checkAgentPath(strict, '/srv/shared/doc.md').allowed).toBe(false);
  expect(checkAgentPath(strict, '/data/extra/x').allowed).toBe(false);
});

it('refuses an excluded subfolder even inside an allowed root', () => {
  expect(checkAgentPath(base, '/srv/ws/secret/key.pem').allowed).toBe(false);
  expect(checkAgentPath(base, '/srv/ws/secret').allowed).toBe(false);
});

it('refuses a path that only shares a text prefix with a root', () => {
  expect(checkAgentPath(base, '/srv/ws-other/file').allowed).toBe(false);
});

it('refuses relative paths, parent segments and paths outside every root', () => {
  expect(checkAgentPath(base, 'notes/a.txt').allowed).toBe(false);
  expect(checkAgentPath(base, '/srv/ws/../etc/passwd').allowed).toBe(false);
  expect(checkAgentPath(base, '/etc/passwd').allowed).toBe(false);
});

it('normalises Windows separators inside the root', () => {
  const win = { ...base, workspacePath: 'C:\\Agents\\ws', sharedRoot: null, extraFolders: [], excludedSubfolders: [] };
  expect(checkAgentPath(win, 'C:\\Agents\\ws\\a.txt').allowed).toBe(true);
  expect(checkAgentPath(win, 'C:/Agents/ws/b.txt').allowed).toBe(true);
  expect(checkAgentPath(win, 'C:\\Agents\\other\\c.txt').allowed).toBe(false);
});
