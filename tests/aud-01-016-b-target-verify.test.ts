import { describe, it, expect } from 'vitest';
import { planTyping, runClickWithRetries } from '../server/target-verify';
import { CASCADE } from '../server/target-cascade';

// Spec file 01 row 016: 3 click-press retry attempts; active focus verification on every typed character.
describe('AUD-01-016-B target verification', () => {
  it('types every character while focus holds', () => {
    expect(planTyping(['a', 'b', 'c'], () => true)).toEqual({ typed: 3, stoppedAt: undefined });
  });

  it('stops before the first character typed after focus is lost', () => {
    expect(planTyping(['a', 'b', 'c'], (i) => i < 1)).toEqual({ typed: 1, stoppedAt: 1 });
  });

  it('checks focus before the first character, so nothing is typed when focus is never on target', () => {
    expect(planTyping(['a'], () => false)).toEqual({ typed: 0, stoppedAt: 0 });
  });

  it('makes 3 click-press attempts and stops at the first success', () => {
    expect(CASCADE.clickPressRetries).toBe(3);
    let calls = 0;
    const r = runClickWithRetries(() => {
      calls += 1;
      return calls === 2;
    });
    expect(r).toEqual({ ok: true, attempts: 2 });
  });

  it('reports failure after all 3 attempts fail', () => {
    let calls = 0;
    expect(runClickWithRetries(() => ((calls += 1), false))).toEqual({ ok: false, attempts: 3 });
    expect(calls).toBe(3);
  });
});
