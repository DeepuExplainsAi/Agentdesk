import { it, expect } from 'vitest';
import {
  SCRIPTED_REFRESHER,
  nextLaunchAt,
  capStdout,
  executionExpired,
  capFailureBackoff,
} from '../server/scripted-refresher';

// AUD-01-109-A: scripted refresher limits. Up to 2 concurrent scripts, 500 ms launch stagger, a 20 s execution cap, a
// 64 KiB stdout cap, and a 1 hour ceiling on failure backoff. The backoff base step is not named in the spec.
it('names the spec limits', () => {
  expect(SCRIPTED_REFRESHER).toEqual({
    maxConcurrent: 2,
    launchStaggerMs: 500,
    executionCapMs: 20_000,
    stdoutCapBytes: 65_536,
    failureBackoffCeilingMs: 3_600_000,
  });
});

it('launches at most two scripts at once and staggers launches by 500 ms', () => {
  expect(nextLaunchAt(10_000, undefined, 0)).toBe(10_000);
  expect(nextLaunchAt(10_000, 9_900, 1)).toBe(10_400);
  expect(nextLaunchAt(10_000, 9_000, 1)).toBe(10_000);
  expect(nextLaunchAt(10_000, 9_000, 2)).toBeNull();
});

it('caps stdout at 65536 bytes without splitting a character', () => {
  expect(Buffer.byteLength(capStdout('a'.repeat(70_000)), 'utf8')).toBe(65_536);
  expect(capStdout('short')).toBe('short');
  const multi = 'é'.repeat(40_000); // 2 bytes each
  expect(Buffer.byteLength(capStdout(multi), 'utf8')).toBeLessThanOrEqual(65_536);
});

it('ends a script at the 20 s execution cap', () => {
  expect(executionExpired(0, 19_999)).toBe(false);
  expect(executionExpired(0, 20_000)).toBe(true);
});

it('caps the failure backoff at one hour', () => {
  expect(capFailureBackoff(600_000)).toBe(600_000);
  expect(capFailureBackoff(7_200_000)).toBe(3_600_000);
});
