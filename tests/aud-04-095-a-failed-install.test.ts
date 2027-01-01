// AUD-04-095-A: failed install self-healing. A relaunch that still runs the older version after an installer was
// launched counts as a failed install; the updater cache is purged on that startup.
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { failedInstallDetected, purgeUpdaterCache } from '../desktop/failed-install-recovery';

describe('failed install detection', () => {
  it('is a failed install when the installer was launched and the running version is older', () => {
    expect(failedInstallDetected({ pendingVersion: 5, launchedAt: 1000, runningVersion: 4 })).toBe(true);
  });

  it('is not a failed install when the running version reached the pending version', () => {
    expect(failedInstallDetected({ pendingVersion: 5, launchedAt: 1000, runningVersion: 5 })).toBe(false);
  });

  it('is not a failed install when no installer was launched', () => {
    expect(failedInstallDetected({ pendingVersion: 5, launchedAt: undefined, runningVersion: 4 })).toBe(false);
  });

  it('is not a failed install when nothing is pending', () => {
    expect(failedInstallDetected({ pendingVersion: undefined, launchedAt: 1000, runningVersion: 4 })).toBe(false);
  });
});

describe('updater cache purge', () => {
  it('removes the updater cache directory and keeps other files', () => {
    const root = mkdtempSync(join(tmpdir(), 'upd-'));
    const cache = join(root, 'updates');
    mkdirSync(join(cache, 'v5'), { recursive: true });
    writeFileSync(join(cache, 'v5', 'pkg.bin'), 'x');
    writeFileSync(join(root, 'keep.txt'), 'y');
    purgeUpdaterCache(cache);
    expect(existsSync(cache)).toBe(false);
    expect(existsSync(join(root, 'keep.txt'))).toBe(true);
  });

  it('does nothing when the cache is absent', () => {
    const root = mkdtempSync(join(tmpdir(), 'upd-'));
    expect(() => purgeUpdaterCache(join(root, 'missing'))).not.toThrow();
  });
});
