// Spec file 00 row 263 (AUD-00-263): on-demand storage usage for named roots. Pure apart from reading the file system.
// Links are counted as links and never followed; a missing root reports as missing with zero bytes.
import { existsSync, lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export type StorageRoot = { name: string; path: string };
export type StorageUsage = { name: string; missing: boolean; bytes: number; files: number };

function walk(path: string): { bytes: number; files: number } {
  let bytes = 0;
  let files = 0;
  const stack = [path];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      const stat = lstatSync(full);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) stack.push(full);
      else if (stat.isFile()) {
        bytes += stat.size;
        files += 1;
      }
    }
  }
  return { bytes, files };
}

export function scanStorageUsage(roots: StorageRoot[]): StorageUsage[] {
  return roots.map((root) => {
    if (!existsSync(root.path)) return { name: root.name, missing: true, bytes: 0, files: 0 };
    return { name: root.name, missing: false, ...walk(root.path) };
  });
}
