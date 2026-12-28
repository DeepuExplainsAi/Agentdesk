import { it, expect } from 'vitest';
import { dialogDecision, DIALOG_LIMITS } from '../server/dialog-policy';

// AUD-01-018-A: an unattended modal dialog is accepted at once; alert text is cut at 2000 characters. While a human has
// used the tab in the last 5000 ms, automation holds and the dialog waits.
it('names the dialog limits from the spec', () => {
  expect(DIALOG_LIMITS).toEqual({ alertTextChars: 2_000, humanHoldMs: 5_000 });
});

it('accepts an unattended dialog and truncates its text at 2000 characters', () => {
  const out = dialogDecision({ now: 10_000, lastHumanActivityAt: undefined, text: 'a'.repeat(2_500) });
  expect(out.action).toBe('accept');
  expect(out.text).toHaveLength(2_000);
});

it('holds while a human was active in the last 5000 ms, then accepts', () => {
  expect(dialogDecision({ now: 10_000, lastHumanActivityAt: 6_000, text: 'ok' }).action).toBe('hold');
  expect(dialogDecision({ now: 11_000, lastHumanActivityAt: 6_000, text: 'ok' }).action).toBe('accept');
  expect(dialogDecision({ now: 10_000, lastHumanActivityAt: 6_000, text: 'ok' }).text).toBe('ok');
});
