// Spec file 00 row 151 (AUD-01-049): startup fallback from a utility child to direct spawning. Pure.
export const STARTUP_FAILURE_LIMIT = 3;

export class StartupFallback {
  private failures = 0;
  private direct = false;

  recordStartupFailure() {
    this.failures += 1;
    if (this.failures >= STARTUP_FAILURE_LIMIT) this.direct = true;
  }

  recordStartupSuccess() {
    this.failures = 0;
  }

  mode(): 'utility' | 'direct' {
    return this.direct ? 'direct' : 'utility';
  }
}
