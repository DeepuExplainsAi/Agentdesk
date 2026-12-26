import { it, expect } from 'vitest';
import {
  checkpointDue,
  CHECKPOINT_TXN_COUNT,
  CHECKPOINT_MIN_GAP_MS,
  CHECKPOINT_FRAME_COUNT,
  CHECKPOINT_PAGE_FAILSAFE,
} from '../server/wal-checkpoint-trigger';

// Spec file 01, section 8.9 row 2 (AUD-01-055): fires every 64 transactions (minimum 1,000 ms gap) or 2,000 WAL
// frames; an 8,000-page automatic checkpoint is the failsafe. Decision (task_plan.md): the failsafe does not wait
// for the 1,000 ms gap.
it('uses the spec values', () => {
  expect(CHECKPOINT_TXN_COUNT).toBe(64);
  expect(CHECKPOINT_MIN_GAP_MS).toBe(1000);
  expect(CHECKPOINT_FRAME_COUNT).toBe(2000);
  expect(CHECKPOINT_PAGE_FAILSAFE).toBe(8000);
});

it('does not fire below 64 transactions', () => {
  expect(checkpointDue({ transactions: 63, frames: 0, pages: 0, msSinceLast: 5000 })).toBe(false);
});

it('fires at 64 transactions once the 1,000 ms gap has passed', () => {
  expect(checkpointDue({ transactions: 64, frames: 0, pages: 0, msSinceLast: 5000 })).toBe(true);
  expect(checkpointDue({ transactions: 64, frames: 0, pages: 0, msSinceLast: 999 })).toBe(false);
  expect(checkpointDue({ transactions: 64, frames: 0, pages: 0, msSinceLast: 1000 })).toBe(true);
});

it('fires at 2,000 WAL frames once the gap has passed', () => {
  expect(checkpointDue({ transactions: 0, frames: 1999, pages: 0, msSinceLast: 5000 })).toBe(false);
  expect(checkpointDue({ transactions: 0, frames: 2000, pages: 0, msSinceLast: 5000 })).toBe(true);
  expect(checkpointDue({ transactions: 0, frames: 2000, pages: 0, msSinceLast: 10 })).toBe(false);
});

it('the 8,000-page failsafe fires without waiting for the gap', () => {
  expect(checkpointDue({ transactions: 0, frames: 0, pages: 7999, msSinceLast: 0 })).toBe(false);
  expect(checkpointDue({ transactions: 0, frames: 0, pages: 8000, msSinceLast: 0 })).toBe(true);
});
