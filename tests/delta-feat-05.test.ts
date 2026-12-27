import { it, expect } from 'vitest';
import {
  nextRetentionPassAt,
  validateRetentionDays,
  defaultRetentionPolicy,
  retentionPlan,
  resumeRetentionPass,
  RETENTION_FIRST_PASS_MS,
  RETENTION_INTERVAL_MS,
} from '../server/data-retention';

// 0.96.7 delta (DLT-FEAT-05): automatic data retention policy.
const DAY = 86_400_000;

it('first pass runs 5 minutes after start, then every 24 hours', () => {
  expect(RETENTION_FIRST_PASS_MS).toBe(300_000);
  expect(RETENTION_INTERVAL_MS).toBe(DAY);
  expect(nextRetentionPassAt(1_000, undefined)).toBe(1_000 + 300_000);
  expect(nextRetentionPassAt(1_000, 5_000)).toBe(5_000 + DAY);
});

it('accepts archive and delete windows from 1 to 3,650 days only', () => {
  expect(validateRetentionDays(1)).toBe(true);
  expect(validateRetentionDays(3_650)).toBe(true);
  expect(validateRetentionDays(0)).toBe(false);
  expect(validateRetentionDays(3_651)).toBe(false);
  expect(validateRetentionDays(2.5)).toBe(false);
});

it('defaults: disabled, side threads only, archive 14 days, delete 30 days, delete files off', () => {
  expect(defaultRetentionPolicy()).toEqual({
    enabled: false,
    kinds: ['side_threads'],
    archiveDays: 14,
    deleteDays: 30,
    deleteFiles: false,
  });
});

it('dry run counts archive and delete candidates of selected kinds without changing anything', () => {
  const now = 100 * DAY;
  const items = [
    { id: 'a', kind: 'side_threads', updatedAt: now - 40 * DAY },
    { id: 'b', kind: 'side_threads', updatedAt: now - 20 * DAY },
    { id: 'c', kind: 'side_threads', updatedAt: now - 1 * DAY },
    { id: 'd', kind: 'main_chats', updatedAt: now - 90 * DAY },
  ];
  const plan = retentionPlan(items, now, defaultRetentionPolicy());
  expect(plan.delete).toEqual(['a']);
  expect(plan.archive).toEqual(['b']);
  expect(plan.kept).toBe(1);
});

it('an interrupted pass resumes after its checkpoint', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  expect(resumeRetentionPass(items, 'a').map((i) => i.id)).toEqual(['b', 'c']);
  expect(resumeRetentionPass(items, undefined).map((i) => i.id)).toEqual(['a', 'b', 'c']);
});
