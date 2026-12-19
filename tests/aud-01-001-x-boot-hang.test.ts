import { it, expect } from 'vitest';
import { bootHangAction, BOOT_HANG_LIMIT_MS, BOOT_HANG_POLL_MS } from '../server/boot-hang';

// Spec file 01, section 8.9: a headless server boot that hangs beyond 15 minutes (polled every minute) makes one
// automatic self-restart. The boot ID guard stops a second restart for the same boot.
it('uses the spec values', () => {
  expect(BOOT_HANG_LIMIT_MS).toBe(15 * 60 * 1000);
  expect(BOOT_HANG_POLL_MS).toBe(60 * 1000);
});

it('does nothing while the boot is ready', () => {
  expect(bootHangAction({ startedAt: 0, now: 99 * 60000, ready: true, restartedBootId: null, bootId: 'b1' })).toBe('none');
});

it('waits up to 15 minutes, then restarts once', () => {
  expect(bootHangAction({ startedAt: 0, now: 15 * 60000, ready: false, restartedBootId: null, bootId: 'b1' })).toBe('wait');
  expect(bootHangAction({ startedAt: 0, now: 15 * 60000 + 1, ready: false, restartedBootId: null, bootId: 'b1' })).toBe('restart');
});

it('does not restart a boot that already restarted once', () => {
  expect(bootHangAction({ startedAt: 0, now: 20 * 60000, ready: false, restartedBootId: 'b1', bootId: 'b1' })).toBe('none');
});

it('a new boot ID after a restart may restart again when it hangs', () => {
  expect(bootHangAction({ startedAt: 0, now: 20 * 60000, ready: false, restartedBootId: 'b1', bootId: 'b2' })).toBe('restart');
});
