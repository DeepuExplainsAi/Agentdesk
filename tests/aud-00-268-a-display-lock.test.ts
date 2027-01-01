import { describe, it, expect } from 'vitest';
import { DisplaySleepLock } from '../server/display-sleep-lock';

// Spec file 00 row 268: display sleep-prevention locks are held while agents interact with OS windows.
// Reading recorded: the lock is held while at least one agent holds it; it releases after 600,000 ms with no control.
describe('AUD-00-268-A display sleep-prevention lock', () => {
  it('is held while any holder is active and free when none are', () => {
    const lock = new DisplaySleepLock();
    lock.acquire('agent-a', 0);
    lock.acquire('agent-b', 0);
    expect(lock.held()).toBe(true);
    lock.release('agent-a');
    expect(lock.held()).toBe(true);
    lock.release('agent-b');
    expect(lock.held()).toBe(false);
  });

  it('releases after 600,000 ms with no control, and not before', () => {
    const lock = new DisplaySleepLock();
    lock.acquire('agent-a', 0);
    lock.touch(1_000);
    expect(lock.releaseDue(600_999)).toBe(false);
    expect(lock.releaseDue(601_000)).toBe(true);
  });

  it('a control inside the window restarts the idle clock', () => {
    const lock = new DisplaySleepLock();
    lock.acquire('agent-a', 0);
    lock.touch(500_000);
    expect(lock.releaseDue(900_000)).toBe(false);
    expect(lock.releaseDue(1_100_000)).toBe(true);
  });
});
