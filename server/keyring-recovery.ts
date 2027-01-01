// Spec file 04 section 3 (AUD-04-028-A): when the operating system keyring has lost the legacy session entries,
// startup says so once. Local data is never written here. The keyring read is injected; the live read is OS-specific.
export const KEYRING_NOTICE =
  'Sign-ins now stay saved in the encrypted application file. Sign in once more to restore them.';

export type KeyringProbe = () => { entries: number };

export function detectKeyringLoss(probe: KeyringProbe): {
  lost: boolean;
  notice: string | null;
  localDataChanged: false;
} {
  let entries: number;
  try {
    entries = probe().entries;
  } catch {
    return { lost: false, notice: null, localDataChanged: false };
  }
  if (entries > 0) return { lost: false, notice: null, localDataChanged: false };
  return { lost: true, notice: KEYRING_NOTICE, localDataChanged: false };
}
