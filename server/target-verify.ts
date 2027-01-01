// Spec file 01 row 016: focus verification while typing and click-press retries. Pure: the engine supplies the checks.
import { CASCADE } from './target-cascade';

/** Focus is checked before every character. Typing stops at the first character whose focus check fails. */
export function planTyping(
  chars: string[],
  focusHoldsAt: (index: number) => boolean,
): { typed: number; stoppedAt: number | undefined } {
  for (let i = 0; i < chars.length; i += 1) {
    if (!focusHoldsAt(i)) return { typed: i, stoppedAt: i };
  }
  return { typed: chars.length, stoppedAt: undefined };
}

/** A click press is attempted up to CASCADE.clickPressRetries times (3); the first success ends the loop. */
export function runClickWithRetries(press: () => boolean): { ok: boolean; attempts: number } {
  for (let attempt = 1; attempt <= CASCADE.clickPressRetries; attempt += 1) {
    if (press()) return { ok: true, attempts: attempt };
  }
  return { ok: false, attempts: CASCADE.clickPressRetries };
}
