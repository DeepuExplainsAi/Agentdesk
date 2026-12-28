import { it, expect } from 'vitest';
import { daemonReadiness, orphanCleanupDue, DAEMON_TIMING } from '../server/automation-daemon-supervisor';

// AUD-01-034-A: the automation daemon is probed every 200 ms until its socket accepts connections; the start fails
// after 20000 ms. After the daemon exits, orphan cleanup waits 2000 ms before it is considered done.
it('names the daemon timing from the spec', () => {
  expect(DAEMON_TIMING).toEqual({ pollMs: 200, startupTimeoutMs: 20_000, orphanWaitMs: 2_000 });
});

it('reports waiting, ready, or timeout by elapsed time and socket state', () => {
  expect(daemonReadiness({ elapsedMs: 0, socketReady: false })).toBe('waiting');
  expect(daemonReadiness({ elapsedMs: 4_000, socketReady: true })).toBe('ready');
  expect(daemonReadiness({ elapsedMs: 19_999, socketReady: false })).toBe('waiting');
  expect(daemonReadiness({ elapsedMs: 20_000, socketReady: false })).toBe('timeout');
  expect(daemonReadiness({ elapsedMs: 20_000, socketReady: true })).toBe('ready');
});

it('considers orphan cleanup due 2000 ms after the daemon exited', () => {
  expect(orphanCleanupDue({ exitedAt: 1_000, now: 2_999 })).toBe(false);
  expect(orphanCleanupDue({ exitedAt: 1_000, now: 3_000 })).toBe(true);
});
