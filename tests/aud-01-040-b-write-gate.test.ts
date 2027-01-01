import { it, expect } from 'vitest';
import { checkAgentWrite } from '../server/agent-confinement';

// Spec file 01 row 40 (AUD-01-040), slice B: one write gate combines the confinement path check with the manifest shield.
// A write that passes the confinement check is still refused when it lands on a hidden manifest segment below the root.
const confinement = {
  workspacePath: '/srv/ws',
  sharedRoot: null,
  extraFolders: [],
  excludedSubfolders: [],
  workspaceOnly: true,
} as any;

it('allows an ordinary write inside the workspace', () => {
  expect(checkAgentWrite(confinement, '/srv/ws/notes/a.txt')).toEqual({ allowed: true, root: '/srv/ws' });
});

it('refuses a write to a hidden manifest segment under the workspace root', () => {
  const denied = checkAgentWrite(confinement, '/srv/ws/.hooks/pre.json');
  expect(denied.allowed).toBe(false);
  expect((denied as { reason: string }).reason).toContain('protected manifest');
});

it('the root itself is not treated as a manifest and outside paths keep their confinement reason', () => {
  expect(checkAgentWrite(confinement, '/srv/ws').allowed).toBe(true);
  expect((checkAgentWrite(confinement, '/etc/passwd') as { reason: string }).reason).toBe('Path is outside the agent folders');
});
