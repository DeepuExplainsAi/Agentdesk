import { it, expect, afterEach } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { registerWorkspaceDiscovery } from '../server/workspace-discovery-command';

// Spec file 00 row 90 (welcome back): the app asks the coordinator for existing local workspaces through a command.
const roots: string[] = [];
afterEach(() => roots.splice(0).forEach((r) => rmSync(r, { recursive: true, force: true })));

it('answers workspace.existing with the workspaces found under the registered roots', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ad-ws-cmd-'));
  roots.push(root);
  mkdirSync(join(root, 'team-a'));
  writeFileSync(join(root, 'team-a', 'agentdesk.db'), '');
  mkdirSync(join(root, 'not-a-workspace'));
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-ws-cmd-store-'))));
  registerWorkspaceDiscovery(core, [root]);
  const out = (await core.execute('workspace.existing', {})) as { workspaces: { name: string }[] };
  expect(out.workspaces.map((w) => w.name)).toEqual(['team-a']);
});

it('answers an empty list when no roots hold a workspace', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ad-ws-cmd-empty-'));
  roots.push(root);
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-ws-cmd-store2-'))));
  registerWorkspaceDiscovery(core, [root]);
  expect(await core.execute('workspace.existing', {})).toEqual({ workspaces: [] });
});
