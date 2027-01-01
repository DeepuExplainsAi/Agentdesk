// AUD-04-072-A: element picker timing, element poll rounds, and secret-page refusal. Pure helpers; the caller supplies clocks.

export const PICKER_CONCEAL_MS = 1_500;
export const PICKER_RESTORE_MS = 5_000;
export const POLL_ROUND_MS = 25_000;

/** Overlays conceal no later than 1500 ms before the snapshot and must restore within 5000 ms after it. */
export function pickerSchedule(snapshotAt: number): { concealAt: number; snapshotAt: number; restoreBy: number } {
  return {
    concealAt: snapshotAt - PICKER_CONCEAL_MS,
    snapshotAt,
    restoreBy: snapshotAt + PICKER_RESTORE_MS,
  };
}

export function pollRoundDeadline(startedAt: number): number {
  return startedAt + POLL_ROUND_MS;
}

export function refuseElementNotes(page: {
  passwordForm: boolean;
  secretDocument: boolean;
}): { refused: true; reason: 'secret_page' } | { refused: false } {
  return page.passwordForm || page.secretDocument ? { refused: true, reason: 'secret_page' } : { refused: false };
}
