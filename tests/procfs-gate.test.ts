import { it, expect } from 'vitest';
import { procfsAvailable } from './support/procfs';

// The release-timer test reads /proc directly. It must run only where procfs exists (Linux).
it('procfs is reported unavailable when the root is missing (macOS, Windows)', () => {
  expect(procfsAvailable('/definitely/not/a/procfs-root')).toBe(false);
});

it('procfs is reported available on this host exactly when /proc/self/stat exists', () => {
  expect(procfsAvailable('/proc')).toBe(process.platform === 'linux');
});
