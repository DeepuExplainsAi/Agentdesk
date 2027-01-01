// AUD-00-051-A: default local server soft-deletion recovery. A deleted default server stays recoverable for 30 days;
// the gate offers Restore Server and Move to System Trash Permanently while inside the window.
import { describe, it, expect } from 'vitest';
import { SOFT_DELETE_WINDOW_MS, softDeleteGate } from '../server/server-soft-delete';

const DAY = 24 * 60 * 60 * 1000;

describe('default local server soft deletion', () => {
  it('keeps a deleted server for 30 days', () => {
    expect(SOFT_DELETE_WINDOW_MS).toBe(30 * DAY);
  });

  it('shows the recovery gate inside the 30-day window, with the two spec actions', () => {
    const g = softDeleteGate({ deletedAt: 0, now: 30 * DAY - 1 });
    expect(g).toEqual({ state: 'recoverable', actions: ['Restore Server', 'Move to System Trash Permanently'] });
  });

  it('has no gate after the window has passed', () => {
    expect(softDeleteGate({ deletedAt: 0, now: 30 * DAY })).toEqual({ state: 'expired', actions: [] });
  });
});
