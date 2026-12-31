// Spec file 01 (AUD-01-005-A): the early packaged entry check. Runs before the main runtime is imported. Checks the
// package metadata (present and parseable, with a name and a main entry) and that the main entry module exists.
// The native error dialog and the headless exit code are wired by the caller.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type EntryCheck = { ok: true } | { ok: false; reason: 'missing-package-metadata' | 'corrupt-package-metadata' | 'missing-entry-module' };

export function checkPackagedEntry(root: string): EntryCheck {
  const metaPath = join(root, 'package.json');
  if (!existsSync(metaPath)) return { ok: false, reason: 'missing-package-metadata' };
  let meta: { name?: unknown; main?: unknown };
  try {
    meta = JSON.parse(readFileSync(metaPath, 'utf8'));
  } catch {
    return { ok: false, reason: 'corrupt-package-metadata' };
  }
  if (typeof meta.name !== 'string' || typeof meta.main !== 'string') return { ok: false, reason: 'corrupt-package-metadata' };
  if (!existsSync(join(root, meta.main))) return { ok: false, reason: 'missing-entry-module' };
  return { ok: true };
}
