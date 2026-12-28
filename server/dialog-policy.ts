// AUD-01-018-A: modal dialog decision for automated tabs. Pure: the browser engine supplies the clock and the timestamp
// of the last human interaction with the tab.
export const DIALOG_LIMITS = { alertTextChars: 2_000, humanHoldMs: 5_000 } as const;

export function dialogDecision(input: {
  now: number;
  lastHumanActivityAt: number | undefined;
  text: string;
}): { action: 'accept' | 'hold'; text: string } {
  const text = [...input.text].slice(0, DIALOG_LIMITS.alertTextChars).join('');
  const humanActive =
    input.lastHumanActivityAt !== undefined && input.now - input.lastHumanActivityAt < DIALOG_LIMITS.humanHoldMs;
  return { action: humanActive ? 'hold' : 'accept', text };
}
