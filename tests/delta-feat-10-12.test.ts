import { it, expect } from 'vitest';
import { triggerDecision, validateConcurrencyLimit, DEFAULT_CONCURRENCY_LIMIT } from '../server/workflow-concurrency';
import { RETRY_POLICY_MODES, isRetryPolicyMode } from '../server/channel-retry-modes';

// 0.96.7 delta (DLT-FEAT-10): overlapping trigger rules are skip (default), queue, or parallel from 2 to 10 (default 3).
// 0.96.7 delta (DLT-FEAT-12): retry policy modes are exactly three.

it('accepts a concurrency limit of 2 to 10 and defaults to 3', () => {
  expect(DEFAULT_CONCURRENCY_LIMIT).toBe(3);
  expect(validateConcurrencyLimit(2)).toBe(true);
  expect(validateConcurrencyLimit(10)).toBe(true);
  expect(validateConcurrencyLimit(1)).toBe(false);
  expect(validateConcurrencyLimit(11)).toBe(false);
});

it('skip starts a run only when none is active, otherwise drops the trigger', () => {
  expect(triggerDecision({ mode: 'skip', active: 0, limit: 3 })).toBe('start');
  expect(triggerDecision({ mode: 'skip', active: 1, limit: 3 })).toBe('skip');
});

it('queue runs one at a time and holds the rest', () => {
  expect(triggerDecision({ mode: 'queue', active: 0, limit: 3 })).toBe('start');
  expect(triggerDecision({ mode: 'queue', active: 1, limit: 3 })).toBe('queue');
});

it('parallel starts up to the limit and queues beyond it', () => {
  expect(triggerDecision({ mode: 'parallel', active: 2, limit: 3 })).toBe('start');
  expect(triggerDecision({ mode: 'parallel', active: 3, limit: 3 })).toBe('queue');
});

it('retry policy modes are exactly the three named', () => {
  expect([...RETRY_POLICY_MODES]).toEqual(['retry_then_ask_lead', 'retry_then_backup_model', 'wait_for_me']);
  expect(isRetryPolicyMode('wait_for_me')).toBe(true);
  expect(isRetryPolicyMode('retry_forever')).toBe(false);
});
