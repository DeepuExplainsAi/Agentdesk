import { EDIT_LOCK_MS } from './mailbox';

export { EDIT_LOCK_MS };

/** A queued item whose text was edited stays locked for EDIT_LOCK_MS (spec file 01, AUD-01-076). */
export function isEditLocked(d: { editLockedUntil?: number }, now: number): boolean {
  return (d.editLockedUntil ?? 0) > now;
}
