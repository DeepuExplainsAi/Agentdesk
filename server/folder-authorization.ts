// Spec file 01 row 38 (AUD-01-038): extra folder authorization and exclusion consolidation. Pure apart from the injected
// existence and writability checks. A filesystem root is refused. Overlap with a protected application directory is refused.
// A parent entry absorbs the child entries it contains, for both extra folders and excluded subfolders.

export function isFilesystemRoot(path: string): boolean {
  return /^\/+$/.test(path) || /^[A-Za-z]:[\\/]*$/.test(path);
}

function normal(path: string): string {
  return path.replace(/\\/g, '/').replace(/\/+$/, '');
}

function within(path: string, root: string): boolean {
  return path === root || path.startsWith(root + '/');
}

/** Keeps the shortest entry for each tree: a path inside an already-kept path is dropped. Duplicates collapse. */
export function consolidateFolders(paths: string[]): string[] {
  const sorted = [...new Set(paths.map(normal))].sort((a, b) => a.length - b.length || a.localeCompare(b));
  const kept: string[] = [];
  for (const path of sorted) if (!kept.some((root) => within(path, root))) kept.push(path);
  return kept.sort();
}

export type FolderAuthorization =
  | { ok: true; folders: string[] }
  | { ok: false; path: string; reason: string };

export function authorizeExtraFolders(input: {
  folders: string[];
  protectedDirs: string[];
  exists: (path: string) => boolean;
  writable: (path: string) => boolean;
}): FolderAuthorization {
  const protectedDirs = input.protectedDirs.map(normal);
  for (const folder of input.folders) {
    if (isFilesystemRoot(folder)) return { ok: false, path: folder, reason: 'A filesystem root cannot be authorized' };
    if (!input.exists(folder)) return { ok: false, path: folder, reason: 'Folder does not exist' };
    if (!input.writable(folder)) return { ok: false, path: folder, reason: 'Folder is not writable' };
    const path = normal(folder);
    if (protectedDirs.some((dir) => within(path, dir) || within(dir, path)))
      return { ok: false, path: folder, reason: 'Folder overlaps protected application configuration' };
  }
  return { ok: true, folders: consolidateFolders(input.folders) };
}
