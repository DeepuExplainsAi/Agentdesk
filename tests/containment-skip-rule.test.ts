import { it, expect } from 'vitest';
// @ts-expect-error plain .mjs helper shared with the containment script
import { unexpectedSkips } from '../scripts/containment-skip-rule.mjs';

it('a skip on the host platform is unexpected, on every host', () => {
  expect(unexpectedSkips(['runs the Linux grandchild test'], 'linux')).toEqual(['runs the Linux grandchild test']);
  expect(unexpectedSkips(['macOS keeps the lease'], 'darwin')).toEqual(['macOS keeps the lease']);
  expect(unexpectedSkips(['Windows job object'], 'win32')).toEqual(['Windows job object']);
});

it('a skip whose title names another platform is expected', () => {
  expect(unexpectedSkips(['macOS keeps the lease'], 'linux')).toEqual([]);
  expect(unexpectedSkips(['Windows job object'], 'linux')).toEqual([]);
  expect(unexpectedSkips(['Linux procfs scan'], 'win32')).toEqual([]);
});

it('a skip with no platform in the title is unexpected', () => {
  expect(unexpectedSkips(['generic containment check'], 'linux')).toEqual(['generic containment check']);
});

// Explicit platform metadata: a title marked "(POSIX only)" is an intentional skip on Windows,
// and still an unexpected skip on a POSIX host.
it('a POSIX-only skip is expected on Windows and unexpected on a POSIX host', () => {
  const title = 'a persistent definition runs two turns (POSIX only)';
  expect(unexpectedSkips([title], 'win32')).toEqual([]);
  expect(unexpectedSkips([title], 'linux')).toEqual([title]);
  expect(unexpectedSkips([title], 'darwin')).toEqual([title]);
});
