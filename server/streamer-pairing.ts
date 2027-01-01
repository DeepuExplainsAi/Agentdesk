// AUD-01-062-A: streamer one-time PIN pairing and streamer auth header. Pure.
import { timingSafeEqual } from 'node:crypto';

function same(a: string, b: string): boolean {
  const x = Buffer.from(a, 'utf8');
  const y = Buffer.from(b, 'utf8');
  return x.length === y.length && timingSafeEqual(x, y);
}

/** A PIN pairs once. Issuing a new PIN replaces an unspent one. Spending a PIN, right or wrong, never reopens it. */
export class OneTimePin {
  private pin: string | null = null;

  issue(pin: string): void {
    this.pin = pin;
  }

  consume(candidate: string): boolean {
    if (this.pin === null) return false;
    const ok = same(candidate, this.pin);
    if (ok) this.pin = null;
    return ok;
  }
}

/** The streamer auth header must be present and match the expected token exactly. */
export function streamerAuthOk(presented: string | undefined, expected: string): boolean {
  if (!presented || !expected) return false;
  return same(presented, expected);
}
