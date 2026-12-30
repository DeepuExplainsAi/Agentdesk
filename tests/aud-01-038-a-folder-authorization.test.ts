import { it, expect } from 'vitest';
import { authorizeExtraFolders, consolidateFolders, isFilesystemRoot } from '../server/folder-authorization';

// Spec file 01 row 38 (AUD-01-038): an extra folder must exist, be writable, not be a filesystem root, and not overlap
// the protected application configuration directories. A parent folder absorbs the child entries it contains.
const everything = { exists: () => true, writable: () => true };

it('refuses a filesystem root', () => {
  expect(isFilesystemRoot('/')).toBe(true);
  expect(isFilesystemRoot('C:\\')).toBe(true);
  expect(isFilesystemRoot('/home/u/projects')).toBe(false);
  const r = authorizeExtraFolders({ folders: ['/'], protectedDirs: ['/data'], ...everything });
  expect(r).toMatchObject({ ok: false, reason: expect.stringMatching(/root/) });
});

it('refuses a folder that is missing or not writable', () => {
  expect(authorizeExtraFolders({ folders: ['/a'], protectedDirs: [], exists: () => false, writable: () => true }))
    .toMatchObject({ ok: false, reason: expect.stringMatching(/exist/) });
  expect(authorizeExtraFolders({ folders: ['/a'], protectedDirs: [], exists: () => true, writable: () => false }))
    .toMatchObject({ ok: false, reason: expect.stringMatching(/writ/) });
});

it('refuses a folder that overlaps a protected application directory, in either direction', () => {
  const protectedDirs = ['/home/u/data'];
  expect(authorizeExtraFolders({ folders: ['/home/u/data/logs'], protectedDirs, ...everything }).ok).toBe(false);
  expect(authorizeExtraFolders({ folders: ['/home/u'], protectedDirs, ...everything }).ok).toBe(false);
  expect(authorizeExtraFolders({ folders: ['/home/u/projects'], protectedDirs, ...everything }).ok).toBe(true);
});

it('a parent folder consolidates and removes its child entries', () => {
  expect(consolidateFolders(['/w/a/b', '/w', '/w/a', '/x'])).toEqual(['/w', '/x']);
  expect(consolidateFolders(['/w/a', '/w/ab'])).toEqual(['/w/a', '/w/ab']);
});

it('excluded subfolders consolidate upward the same way', () => {
  expect(consolidateFolders(['secret', 'secret/keys', 'build'])).toEqual(['build', 'secret']);
});
