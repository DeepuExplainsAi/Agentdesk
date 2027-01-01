// AUD-01-041-A: safe directory removal. A permission error restores owner read, write and execute bits (0700)
// recursively, then retries after each delay the caller supplies. The spec does not name the delays.
import { chmodSync, lstatSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export const OWNER_MODE = 0o700;

function restoreOwnerBits(path: string): void {
  const st = lstatSync(path);
  if (st.isSymbolicLink()) return;
  chmodSync(path, OWNER_MODE);
  if (!st.isDirectory()) return;
  for (const name of readdirSync(path)) restoreOwnerBits(join(path, name));
}

function isPermissionError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException)?.code;
  return code === 'EACCES' || code === 'EPERM';
}

export async function safeRemoveDir(path: string, retryDelaysMs: number[]): Promise<void> {
  try {
    rmSync(path, { recursive: true, force: true });
    return;
  } catch (error) {
    if (!isPermissionError(error)) throw error;
  }
  let lastError: unknown = null;
  for (const delay of [0, ...retryDelaysMs]) {
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    try {
      restoreOwnerBits(path);
      rmSync(path, { recursive: true, force: true });
      return;
    } catch (error) {
      lastError = error;
      if (!isPermissionError(error)) throw error;
    }
  }
  throw lastError;
}
