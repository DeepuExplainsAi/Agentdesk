// Spec file 00 row 268: display sleep-prevention lock held while agents act on OS windows. Pure: the caller supplies the clock.
export const DISPLAY_IDLE_RELEASE_MS = 600_000;

export class DisplaySleepLock {
  private holders = new Set<string>();
  private lastControlAt = 0;

  acquire(holder: string, now: number) {
    this.holders.add(holder);
    this.lastControlAt = now;
  }

  release(holder: string) {
    this.holders.delete(holder);
  }

  held(): boolean {
    return this.holders.size > 0;
  }

  touch(now: number) {
    this.lastControlAt = now;
  }

  /** True once no control has arrived for DISPLAY_IDLE_RELEASE_MS; the lock then lets the display sleep. */
  releaseDue(now: number): boolean {
    return this.held() && now - this.lastControlAt >= DISPLAY_IDLE_RELEASE_MS;
  }
}
