// Spec file 00 row 90 (AUD-00-046-A): finds previously created local workspaces. A workspace is a folder that holds
// an agentdesk.db file. Results are de-duplicated and sorted newest first by the database file's modified time.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

export type ExistingWorkspace = { path: string; name: string; lastUsedAt: number };

export function findExistingWorkspaces(roots: string[]): ExistingWorkspace[] {
  const seen = new Map<string, ExistingWorkspace>();
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const path = resolve(join(root, entry.name));
      const db = join(path, 'agentdesk.db');
      if (!existsSync(db) || !statSync(db).isFile()) continue;
      if (seen.has(path)) continue;
      seen.set(path, { path, name: entry.name, lastUsedAt: statSync(db).mtimeMs });
    }
  }
  return [...seen.values()].sort((a, b) => b.lastUsedAt - a.lastUsedAt);
}
