// Spec file 04 (Read-Only and Lost File Access Recovery, Code 8 and Rollback Code 776, AUD-04-025-A): a read that meets a lost
// handle reopens the read handle and retries the read once. Any other error is returned unchanged.
import type { DatabaseSync } from 'node:sqlite';

/** SQLITE_READONLY is 8; SQLITE_READONLY_ROLLBACK is 776. */
export function isLostHandleError(error: unknown): boolean {
  const code = (error as { errcode?: unknown } | null)?.errcode;
  return code === 8 || code === 776;
}

// AUD-04-025-B: a path that is transiently inaccessible (a sleeping network volume, or an external lock
// conflict) is worth retrying. A missing or refused path is not.
const TRANSIENT_PATH_CODES = new Set(['ETIMEDOUT', 'EHOSTUNREACH', 'EHOSTDOWN', 'ENETDOWN', 'ENETUNREACH', 'EBUSY', 'EAGAIN']);

export function classifyPathAccess(error: unknown): 'transient' | 'permanent' {
  const e = error as { code?: unknown; errcode?: unknown } | null;
  if (typeof e?.code === 'string' && TRANSIENT_PATH_CODES.has(e.code)) return 'transient';
  if (e?.errcode === 5) return 'transient';
  return 'permanent';
}

export class RecoverableHandle {
  private handle: DatabaseSync;

  constructor(private readonly open: () => DatabaseSync) {
    this.handle = open();
  }

  /** Runs one read. On a lost handle it closes the handle, opens a new one and runs the read a single time more. */
  read<T>(run: (db: DatabaseSync) => T): T {
    try {
      return run(this.handle);
    } catch (error) {
      if (!isLostHandleError(error)) throw error;
      try {
        this.handle.close();
      } catch {
        /* the handle was already lost */
      }
      this.handle = this.open();
      return run(this.handle);
    }
  }

  close(): void {
    this.handle.close();
  }
}
