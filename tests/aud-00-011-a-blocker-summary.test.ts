// AUD-00-011-A: idle-restart blocker tracking. Every one of the 14 barriers has a label; the summary lists open barriers in
// model order, with a count and a blocked flag.
import { describe, it, expect } from 'vitest';
import { IDLE_RESTART_BARRIERS } from '../server/idle-restart';
import { BARRIER_LABELS, blockerSummary } from '../server/idle-blocker-summary';

describe('idle-restart blocker tracking', () => {
  it('labels all 14 barriers, with unique non-empty labels', () => {
    expect(IDLE_RESTART_BARRIERS.length).toBe(14);
    for (const b of IDLE_RESTART_BARRIERS) expect(BARRIER_LABELS[b].length).toBeGreaterThan(0);
    expect(new Set(Object.values(BARRIER_LABELS)).size).toBe(14);
  });

  it('is not blocked when no barrier is open', () => {
    expect(blockerSummary([])).toEqual({ count: 0, blocked: false, labels: [] });
  });

  it('lists open barriers in model order', () => {
    const s = blockerSummary(['startup-initialization', 'active-agent-turn']);
    expect(s.blocked).toBe(true);
    expect(s.count).toBe(2);
    expect(s.labels).toEqual([BARRIER_LABELS['active-agent-turn'], BARRIER_LABELS['startup-initialization']]);
  });
});
