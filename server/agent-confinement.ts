// Spec file 03 row 110 (AUD-03-110-A): per-agent filesystem confinement. Private workspace path, shared root, up to 32
// authorized extra folders, excluded subfolders, and the workspace-only toggle. Decision (spec gives no default): the toggle
// starts off.
import type { Store } from './db';

export const MAX_EXTRA_FOLDERS = 32;
const PATH_LIMIT = 1024;

export type AgentConfinement = {
  workspacePath: string;
  sharedRoot: string | null;
  extraFolders: string[];
  excludedSubfolders: string[];
  workspaceOnly: boolean;
};

function absolutePath(value: string, name: string): string {
  if (!value || value.length > PATH_LIMIT) throw new Error(`${name} is required (up to ${PATH_LIMIT} characters)`);
  if (!(value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value))) throw new Error(`${name} must be absolute`);
  if (value.split(/[\\/]/).includes('..')) throw new Error(`${name} must not contain a parent segment`);
  return value;
}

export function saveAgentConfinement(store: Store, agentId: string, input: AgentConfinement): void {
  if (!agentId) throw new Error('Agent identifier is required');
  const workspacePath = absolutePath(input.workspacePath, 'Workspace path');
  const sharedRoot = input.sharedRoot === null ? null : absolutePath(input.sharedRoot, 'Shared root');
  if (input.extraFolders.length > MAX_EXTRA_FOLDERS) throw new Error(`Authorized extra folders are limited to ${MAX_EXTRA_FOLDERS}`);
  const extra = input.extraFolders.map((p) => absolutePath(p, 'Extra folder'));
  if (new Set(extra).size !== extra.length) throw new Error('Extra folders must be unique (duplicate)');
  for (const sub of input.excludedSubfolders) {
    if (sub.startsWith('/') || /^[A-Za-z]:/.test(sub)) throw new Error('Excluded subfolder must be relative');
    if (sub.split(/[\\/]/).includes('..')) throw new Error('Excluded subfolder must not contain a parent segment');
  }
  store.put('agentConfinement', {
    id: agentId,
    workspacePath,
    sharedRoot,
    extraFolders: extra,
    excludedSubfolders: input.excludedSubfolders,
    workspaceOnly: input.workspaceOnly === true,
  });
}

export function loadAgentConfinement(store: Store, agentId: string): ({ agentId: string } & AgentConfinement) | undefined {
  const row = store.get<any>('agentConfinement', agentId);
  if (!row) return undefined;
  return {
    agentId,
    workspacePath: row.workspacePath,
    sharedRoot: row.sharedRoot,
    extraFolders: row.extraFolders,
    excludedSubfolders: row.excludedSubfolders,
    workspaceOnly: row.workspaceOnly,
  };
}
