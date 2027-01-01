import { it, expect } from 'vitest';
import { queueCounts } from '../server/process-monitor';

// Spec file 01, section 8.9 (AUD-01-001): the resource monitor samples the real queue counts, not only active runs.
it('counts active runs, queued and running deliveries, and attention entries from live state', () => {
  const counts = queueCounts({
    activeRuns: 2,
    deliveries: [{ status: 'queued' }, { status: 'queued' }, { status: 'running' }, { status: 'done' }],
    attentionEntries: 3,
  });
  expect(counts).toEqual({ activeRuns: 2, queuedDeliveries: 2, runningDeliveries: 1, attentionEntries: 3 });
});

it('an empty state reports zeros, and unknown statuses are not counted as queued', () => {
  expect(queueCounts({ activeRuns: 0, deliveries: [{ status: 'weird' }], attentionEntries: 0 })).toEqual({
    activeRuns: 0,
    queuedDeliveries: 0,
    runningDeliveries: 0,
    attentionEntries: 0,
  });
});
