import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { diskAlert, setDiskAlert, diskAlertFor, noteDiskAlert } from '../src/disk-alert';

// Spec file 04 (AUD-04-024-C): a storage_full response shows a disk alert banner until the user dismisses it.
it('a storage_full response yields the disk alert text; other responses yield nothing', () => {
  expect(diskAlertFor({ code: 'storage_full', error: 'The disk is full' })).toBe('The disk is full');
  expect(diskAlertFor({ error: 'Operation failed' })).toBeNull();
  expect(diskAlertFor(null)).toBeNull();
});

it('noting a disk alert sets the banner signal and dismissing clears it', () => {
  noteDiskAlert({ code: 'storage_full', error: 'The disk is full' });
  expect(diskAlert()).toBe('The disk is full');
  setDiskAlert(null);
  expect(diskAlert()).toBeNull();
});

it('the API client notes every command response for the banner', () => {
  expect(readFileSync('src/api.ts', 'utf8')).toMatch(/const body = await response\.json\(\);\s*noteDiskAlert\(body\);/);
});

it('the app mounts the banner and the banner announces itself as an alert', () => {
  expect(readFileSync('src/App.tsx', 'utf8')).toMatch(/<DiskAlertBanner \/>/);
  expect(readFileSync('src/components/DiskAlertBanner.tsx', 'utf8')).toMatch(/role="alert"/);
});
