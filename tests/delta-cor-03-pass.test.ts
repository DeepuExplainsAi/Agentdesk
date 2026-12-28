import { it, expect } from 'vitest';
import {
  runBackgroundCompactionPass,
  estimateHistoryFill,
  backgroundCompactionFailures,
} from '../server/background-compaction';

// 0.96.7 delta (DLT-COR-03 / DLT-ADD-01): one background compaction pass. Off does nothing; below 65 percent waits;
// at or above 65 percent prepares; a failed preparation counts, and 2 failures in a row halt the pass.
it('the toggle off never prepares, whatever the fill', async () => {
  let calls = 0;
  const out = await runBackgroundCompactionPass({ enabled: false, fill: 0.9, failedPrepares: 0, prepare: async () => (calls++, true) });
  expect(out.step).toBe('off');
  expect(calls).toBe(0);
});

it('below 65 percent the pass waits; at 65 percent it prepares and a success clears the failure count', async () => {
  let calls = 0;
  const wait = await runBackgroundCompactionPass({ enabled: true, fill: 0.64, failedPrepares: 1, prepare: async () => (calls++, true) });
  expect(wait).toEqual({ step: 'wait', failedPrepares: 1 });
  expect(calls).toBe(0);
  const prepared = await runBackgroundCompactionPass({ enabled: true, fill: 0.65, failedPrepares: 1, prepare: async () => (calls++, true) });
  expect(prepared).toEqual({ step: 'prepare', failedPrepares: 0 });
  expect(calls).toBe(1);
});

it('a thrown preparation counts as a failure, and two failures halt the pass', async () => {
  const failing = async () => {
    throw new Error('history changed');
  };
  const first = await runBackgroundCompactionPass({ enabled: true, fill: 0.8, failedPrepares: 0, prepare: failing });
  expect(first).toEqual({ step: 'prepare', failedPrepares: 1 });
  const second = await runBackgroundCompactionPass({ enabled: true, fill: 0.8, failedPrepares: first.failedPrepares, prepare: failing });
  expect(second.failedPrepares).toBe(2);
  let calls = 0;
  const halted = await runBackgroundCompactionPass({ enabled: true, fill: 0.9, failedPrepares: 2, prepare: async () => (calls++, true) });
  expect(halted.step).toBe('halt');
  expect(calls).toBe(0);
});

it('the fill estimate is history characters over four, divided by the budget in tokens', () => {
  expect(estimateHistoryFill([{ text: 'x'.repeat(200) }] as any, 100)).toBeCloseTo(0.5, 5);
  expect(estimateHistoryFill([], 100)).toBe(0);
  expect(estimateHistoryFill([{ text: 'abc' }] as any, 0)).toBe(0);
});

it('failure counts are kept per conversation in a shared map', () => {
  backgroundCompactionFailures.set('conv-x', 2);
  expect(backgroundCompactionFailures.get('conv-x')).toBe(2);
  backgroundCompactionFailures.delete('conv-x');
});

// Wiring proof (source text): the runner calls the pass after a finished turn, and only when the toggle is on.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
it('the runner calls the background pass after a finished turn, gated by the toggle', () => {
  const src = readFileSync(resolve('server/runner.ts'), 'utf8');
  expect(src).toContain('runBackgroundCompactionPass({');
  expect(src).toMatch(/backgroundCompactionFromPreferences\(process\.env\.AGENTDESK_DATA_DIR/);
  expect(src.indexOf('runBackgroundCompactionPass({')).toBeGreaterThan(src.indexOf('completed = true;'));
});
