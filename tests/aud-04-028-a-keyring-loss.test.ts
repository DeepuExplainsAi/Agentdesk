import { it, expect } from 'vitest';
import { detectKeyringLoss, KEYRING_NOTICE } from '../server/keyring-recovery';

// Spec file 04 section 3 (AUD-04-028-A): startup detects an empty legacy keyring, leaves local data untouched,
// and shows a notice on Account Login that sign-ins now persist in the encrypted application file.
it('an empty legacy keyring raises the notice and reports that nothing was changed', () => {
  const result = detectKeyringLoss(() => ({ entries: 0 }));
  expect(result).toEqual({ lost: true, notice: KEYRING_NOTICE, localDataChanged: false });
  expect(KEYRING_NOTICE).toMatch(/encrypted application file/);
  expect(KEYRING_NOTICE).toMatch(/sign in once more/i);
});

it('a keyring that still holds entries raises no notice', () => {
  expect(detectKeyringLoss(() => ({ entries: 2 }))).toEqual({ lost: false, notice: null, localDataChanged: false });
});

it('a keyring that cannot be read raises no notice and does not throw', () => {
  const result = detectKeyringLoss(() => {
    throw new Error('keychain locked');
  });
  expect(result).toEqual({ lost: false, notice: null, localDataChanged: false });
});
