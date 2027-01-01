import { it, expect } from 'vitest';
import { reapCandidates, idleThresholdMs, IDLE_REAP_MS, IDLE_REAP_PRESSURE_MS } from '../server/browser-reaper';

// Spec file 00 (AUD-00-267-A): the idle-tab reaper picks tabs idle past the threshold. A tab the
// user has taken over, or one under capture protection, is never reaped. Pressure shortens the wait.
const now = 10_000_000;
const tab = (id: string, idleMs: number, extra: Partial<{ takeover: boolean; protected: boolean }> = {}) => ({
  id,
  lastUsed: now - idleMs,
  takeover: extra.takeover ?? false,
  captureProtected: extra.protected ?? false,
});

it('uses 900000 ms normally and 300000 ms under pressure', () => {
  expect(IDLE_REAP_MS).toBe(900000);
  expect(IDLE_REAP_PRESSURE_MS).toBe(300000);
  expect(idleThresholdMs(false)).toBe(900000);
  expect(idleThresholdMs(true)).toBe(300000);
});

it('reaps only tabs idle at or past the threshold', () => {
  const tabs = [tab('idle', IDLE_REAP_MS), tab('fresh', IDLE_REAP_MS - 1)];
  expect(reapCandidates(tabs, now, idleThresholdMs(false))).toEqual(['idle']);
});

it('under pressure a tab idle for 300000 ms is reaped', () => {
  const tabs = [tab('a', IDLE_REAP_PRESSURE_MS), tab('b', IDLE_REAP_PRESSURE_MS - 1)];
  expect(reapCandidates(tabs, now, idleThresholdMs(true))).toEqual(['a']);
});

it('never reaps a tab under takeover or capture protection', () => {
  const tabs = [tab('taken', IDLE_REAP_MS * 2, { takeover: true }), tab('held', IDLE_REAP_MS * 2, { protected: true })];
  expect(reapCandidates(tabs, now, idleThresholdMs(true))).toEqual([]);
});
