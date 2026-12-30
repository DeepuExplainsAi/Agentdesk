// Spec file 03 row 093: library folder limits and sibling-name uniqueness. Pure.
export const LIBRARY_FOLDER_LIMITS = {
  folders: 500,
  nameChars: 80,
  nestingLevels: 5,
  placements: 20_000,
  files: 2_000,
} as const;

/** Top-level folders have depth 1; a folder may sit at most 5 levels deep. */
export function folderCreateAllowed(input: { folderCount: number; depth: number; nameLength: number }): boolean {
  return (
    input.folderCount < LIBRARY_FOLDER_LIMITS.folders &&
    input.depth <= LIBRARY_FOLDER_LIMITS.nestingLevels &&
    input.nameLength >= 1 &&
    input.nameLength <= LIBRARY_FOLDER_LIMITS.nameChars
  );
}

export function placementAllowed(count: number): boolean {
  return count < LIBRARY_FOLDER_LIMITS.placements;
}

export function fileAllowed(count: number): boolean {
  return count < LIBRARY_FOLDER_LIMITS.files;
}

/** Sibling folder names compare case-insensitively after trimming. */
export function siblingNameConflict(siblings: string[], candidate: string): boolean {
  const wanted = candidate.trim().toLowerCase();
  return siblings.some((s) => s.trim().toLowerCase() === wanted);
}
