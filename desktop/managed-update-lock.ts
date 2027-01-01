// Spec file 00 (AUD-00-013-A): managed-update lock. When a host supervisor manages updates, the update controls are locked
// and a read-only notice is shown. The notice text is this build's wording; the spec names none. Pure.
export const MANAGED_UPDATE_NOTICE = 'Updates are managed by your host supervisor. Contact your administrator to update.';

export function managedUpdateLock(input: { hostSupervised: boolean }): { locked: boolean; notice: string | null } {
  return input.hostSupervised ? { locked: true, notice: MANAGED_UPDATE_NOTICE } : { locked: false, notice: null };
}
