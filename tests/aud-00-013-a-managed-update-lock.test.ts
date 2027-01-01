// AUD-00-013-A: managed-update lock. When a host supervisor manages updates, the update controls are locked and a read-only
// notice is shown. Otherwise nothing is locked.
import { describe, it, expect } from 'vitest';
import { managedUpdateLock } from '../desktop/managed-update-lock';

describe('managed-update lock', () => {
  it('locks the update controls with a read-only notice when a host supervisor manages updates', () => {
    const lock = managedUpdateLock({ hostSupervised: true });
    expect(lock.locked).toBe(true);
    expect(lock.notice).toMatch(/managed by|supervisor/i);
  });

  it('is unlocked with no notice when updates are not host-managed', () => {
    expect(managedUpdateLock({ hostSupervised: false })).toEqual({ locked: false, notice: null });
  });
});
