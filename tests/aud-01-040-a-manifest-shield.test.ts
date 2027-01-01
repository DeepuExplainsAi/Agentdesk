import { it, expect } from 'vitest';
import { manifestWriteDenied } from '../server/manifest-shield';

// Spec file 01 row 40 (AUD-01-040): inside an authorized writable folder, writes to hidden dot-directories and
// hidden configuration manifests are denied. The spec names no list, so any hidden segment below the root counts.
it('denies writes to hidden segments below the writable root', () => {
  expect(manifestWriteDenied('/ws/repo/.agents/hooks.json', '/ws/repo')).toBe(true);
  expect(manifestWriteDenied('/ws/repo/.env', '/ws/repo')).toBe(true);
  expect(manifestWriteDenied('/ws/repo/src/.cache/x.ts', '/ws/repo')).toBe(true);
});

it('allows ordinary files, and a dot in the root itself is not a hidden segment', () => {
  expect(manifestWriteDenied('/ws/repo/src/app.ts', '/ws/repo')).toBe(false);
  expect(manifestWriteDenied('/home/u/.projects/repo/src/app.ts', '/home/u/.projects/repo')).toBe(false);
});

it('refuses a path that is not under the root', () => {
  expect(() => manifestWriteDenied('/other/.x', '/ws/repo')).toThrow(/outside/);
});
