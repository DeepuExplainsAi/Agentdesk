// Spec file 00 row 90 (AUD-00-046-B): exposes the welcome-back discovery as the workspace.existing command.
import type { Core } from './core';
import { findExistingWorkspaces } from './workspace-discovery';

export function registerWorkspaceDiscovery(core: Core, roots: string[]): void {
  core.handlers.set('workspace.existing', async () => ({
    workspaces: findExistingWorkspaces(roots),
  }));
}
