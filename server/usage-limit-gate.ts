// AUD-04-049-B: usage limit gate. One entry per provider, account and model tuple. Pure: the caller supplies time.
export const USAGE_GATE = {
  failedModelCooldownMs: 600_000,
  credentialBaseMs: 600_000,
  credentialCapMs: 3_600_000,
  resetGraceMs: 30_000,
  missingResetPollMaxMs: 900_000,
} as const;

export type GateReason =
  | { kind: 'failed-model' }
  | { kind: 'credential'; repeats: number }
  | { kind: 'known-reset'; resetAt: number }
  | { kind: 'missing-reset' };

type Entry = { until: number; account: string; credential: boolean };

const keyOf = (provider: string, account: string, model: string) => JSON.stringify([provider, account, model]);

export class UsageLimitGate {
  private readonly entries = new Map<string, Entry>();
  private readonly credentialRepeats = new Map<string, number>();

  /** Each refused or expired credential on the tuple doubles its hold; renewal resets the count. */
  registerCredentialFailure(provider: string, account: string, model: string, now: number): number {
    const key = keyOf(provider, account, model);
    const repeats = (this.credentialRepeats.get(key) ?? 0) + 1;
    this.credentialRepeats.set(key, repeats);
    return this.register(provider, account, model, { kind: 'credential', repeats }, now);
  }

  /** Registers or extends the hold for the tuple. Returns the time the hold ends. */
  register(provider: string, account: string, model: string, reason: GateReason, now: number): number {
    const until = holdEnd(reason, now);
    const key = keyOf(provider, account, model);
    const prior = this.entries.get(key);
    const next: Entry = {
      until: Math.max(until, prior && prior.until > now ? prior.until : 0),
      account: provider + '\u0000' + account,
      credential: reason.kind === 'credential',
    };
    this.entries.set(key, next);
    return next.until;
  }

  isHeld(provider: string, account: string, model: string, now: number): boolean {
    const entry = this.entries.get(keyOf(provider, account, model));
    return !!entry && entry.until > now;
  }

  /** A renewed credential releases the credential holds of that account, and only those. */
  renewCredential(provider: string, account: string): number {
    const owner = provider + '\u0000' + account;
    let woken = 0;
    for (const [key, entry] of this.entries) {
      if (entry.credential && entry.account === owner) {
        this.entries.delete(key);
        this.credentialRepeats.delete(key);
        woken++;
      }
    }
    return woken;
  }

  /** Delay before the next usage poll: the reset plus grace when known, otherwise the 900000 ms maximum. */
  static pollDelayMs(now: number, resetAt?: number): number {
    if (resetAt === undefined) return USAGE_GATE.missingResetPollMaxMs;
    return Math.max(0, resetAt + USAGE_GATE.resetGraceMs - now);
  }
}

function holdEnd(reason: GateReason, now: number): number {
  switch (reason.kind) {
    case 'failed-model':
      return now + USAGE_GATE.failedModelCooldownMs;
    case 'credential': {
      const step = USAGE_GATE.credentialBaseMs * 2 ** Math.max(0, reason.repeats - 1);
      return now + Math.min(USAGE_GATE.credentialCapMs, step);
    }
    case 'known-reset':
      return reason.resetAt + USAGE_GATE.resetGraceMs;
    case 'missing-reset':
      return now + USAGE_GATE.missingResetPollMaxMs;
  }
}

/** The gate shared by the provider account loop. */
export const usageLimitGate = new UsageLimitGate();
