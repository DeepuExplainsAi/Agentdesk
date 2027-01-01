import { it, expect } from 'vitest';
import { pickerSchedule, pollRoundDeadline, refuseElementNotes, PICKER_CONCEAL_MS, PICKER_RESTORE_MS, POLL_ROUND_MS } from '../server/element-picker';

// AUD-04-072-A: element picker overlay timing, element poll rounds, and refusal of element note extraction on secret
// pages (password forms and secret documents), so credential values cannot reach prompt history.
it('the timing constants match the spec', () => {
  expect(PICKER_CONCEAL_MS).toBe(1_500);
  expect(PICKER_RESTORE_MS).toBe(5_000);
  expect(POLL_ROUND_MS).toBe(25_000);
});

it('overlays are concealed 1500 ms before the snapshot and restored within 5000 ms after it', () => {
  expect(pickerSchedule(10_000)).toEqual({ concealAt: 8_500, snapshotAt: 10_000, restoreBy: 15_000 });
});

it('an element poll round waits 25000 ms', () => {
  expect(pollRoundDeadline(1_000)).toBe(26_000);
});

it('a password form refuses element note extraction', () => {
  expect(refuseElementNotes({ passwordForm: true, secretDocument: false })).toEqual({
    refused: true,
    reason: 'secret_page',
  });
});

it('a secret document refuses element note extraction', () => {
  expect(refuseElementNotes({ passwordForm: false, secretDocument: true })).toEqual({
    refused: true,
    reason: 'secret_page',
  });
});

it('an ordinary page allows element note extraction', () => {
  expect(refuseElementNotes({ passwordForm: false, secretDocument: false })).toEqual({ refused: false });
});
