import { manifestWriteDenied } from './manifest-shield';
// Spec file 03 row 110 (AUD-03-110-A): per-agent filesystem confinement. Private workspace path, shared root, up to 32
// authorized extra folders, excluded subfolders, and the workspace-only toggle. Decision (spec gives no default): the toggle
// starts off.
import type { Store } from './db';

export const MAX_EXTRA_FOLDERS = 32;
// AUD-03-110-C: the excluded-folder blacklist holds up to 32 protected subfolders per agent.
export const MAX_EXCLUDED_SUBFOLDERS = 32;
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
  if (input.excludedSubfolders.length > MAX_EXCLUDED_SUBFOLDERS)
    throw new Error(`Excluded subfolders are limited to ${MAX_EXCLUDED_SUBFOLDERS}`);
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

export type PathCheck = { allowed: true; root: string } | { allowed: false; reason: string };

/** Separators are unified to '/', so Windows and POSIX paths compare the same way. */
function slash(value: string): string {
  return value.replace(/\\/g, '/').replace(/\/+$/, '') || '/';
}

function within(path: string, root: string): boolean {
  return path === root || path.startsWith(root === '/' ? '/' : root + '/');
}

/**
 * AUD-03-110-B: a logical path check over the confinement record. Relative paths and parent segments are refused. The roots are
 * the workspace, plus the shared root and extra folders unless the workspace-only toggle is on. Excluded subfolders are refused
 * everywhere. This is not OS confinement.
 */
export function checkAgentPath(confinement: AgentConfinement, target: string): PathCheck {
  if (!(target.startsWith('/') || /^[A-Za-z]:[\\/]/.test(target))) return { allowed: false, reason: 'Path must be absolute' };
  if (target.split(/[\\/]/).includes('..')) return { allowed: false, reason: 'Path must not contain a parent segment' };
  const path = slash(target);
  if (confinement.excludedSubfolders.some((folder) => within(path, slash(folder))))
    return { allowed: false, reason: 'Path is in an excluded subfolder' };
  const roots = confinement.workspaceOnly
    ? [confinement.workspacePath]
    : [confinement.workspacePath, ...(confinement.sharedRoot ? [confinement.sharedRoot] : []), ...confinement.extraFolders];
  for (const root of roots) {
    const normal = slash(root);
    if (within(path, normal)) return { allowed: true, root: normal };
  }
  return { allowed: false, reason: 'Path is outside the agent folders' };
}

/**
 * AUD-01-040-B: the write gate. A write must pass the confinement check, then the manifest shield for the root it
 * landed under. Hidden segments below the root are refused for writes; reads use checkAgentPath alone.
 */
export function checkAgentWrite(confinement: AgentConfinement, target: string): PathCheck {
  const check = checkAgentPath(confinement, target);
  if (!check.allowed) return check;
  if (manifestWriteDenied(target, check.root))
    return { allowed: false, reason: 'Path is a protected manifest location' };
  return check;
}
