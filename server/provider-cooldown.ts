// Account cooldown for provider key slots after a rate-limit or throttle refusal (spec file 04, row 185).
// In memory only: a restart clears holds, which is the same as the provider's own window expiring.

export const COOLDOWN_MIN_MS = 60000;
export const COOLDOWN_MAX_MS = 900000;

export class ProviderCooldown {
  private until = new Map<string, number>();
  private strikes = new Map<string, number>();

  /**
   * Hold a slot. A server-given delay (Retry-After) is the cooldown; without one the cooldown
   * doubles from COOLDOWN_MIN_MS on each consecutive refusal, up to COOLDOWN_MAX_MS.
   * Returns the absolute time the hold ends.
   */
  hold(slot: string, retryAfterMs: number | undefined, now = Date.now()): number {
    const strike = (this.strikes.get(slot) ?? 0) + 1;
    this.strikes.set(slot, strike);
    const exponential = Math.min(COOLDOWN_MAX_MS, COOLDOWN_MIN_MS * 2 ** (strike - 1));
    const wait =
      retryAfterMs !== undefined ? Math.min(COOLDOWN_MAX_MS, Math.max(0, retryAfterMs)) : exponential;
    const end = now + wait;
    this.until.set(slot, Math.max(end, this.until.get(slot) ?? 0));
    return end;
  }

  isHeld(slot: string, now = Date.now()): boolean {
    return (this.until.get(slot) ?? 0) > now;
  }

  remaining(slot: string, now = Date.now()): number {
    return Math.max(0, (this.until.get(slot) ?? 0) - now);
  }

  release(slot: string): void {
    this.until.delete(slot);
    this.strikes.delete(slot);
  }
}

/** One process-wide cooldown table shared by every provider runner. */
export const providerCooldown = new ProviderCooldown();
