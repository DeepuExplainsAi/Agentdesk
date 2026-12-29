import { it, expect } from 'vitest';
import { UsageLimitGate, USAGE_GATE } from '../server/usage-limit-gate';

// AUD-04-049-B: the usage limit gate keeps one entry per provider, account and model tuple. Failed-model cooldowns last
// 600000 ms; refused or expired credentials double up to 3600000 ms; a known reset arms a timer at reset plus 30000 ms; a
// missing reset polls at most every 900000 ms.
const T = 1_000_000;

it('uses the spec timing values', () => {
  expect(USAGE_GATE).toEqual({
    failedModelCooldownMs: 600_000,
    credentialBaseMs: 600_000,
    credentialCapMs: 3_600_000,
    resetGraceMs: 30_000,
    missingResetPollMaxMs: 900_000,
  });
});

it('keys each entry by provider, account and model', () => {
  const g = new UsageLimitGate();
  g.register('openai', 'acct-1', 'gpt-a', { kind: 'failed-model' }, T);
  expect(g.isHeld('openai', 'acct-1', 'gpt-a', T)).toBe(true);
  expect(g.isHeld('openai', 'acct-1', 'gpt-b', T)).toBe(false);
  expect(g.isHeld('openai', 'acct-2', 'gpt-a', T)).toBe(false);
  expect(g.isHeld('anthropic', 'acct-1', 'gpt-a', T)).toBe(false);
});

it('failed-model cooldown expires after 600000 ms', () => {
  const g = new UsageLimitGate();
  expect(g.register('p', 'a', 'm', { kind: 'failed-model' }, T)).toBe(T + 600_000);
  expect(g.isHeld('p', 'a', 'm', T + 599_999)).toBe(true);
  expect(g.isHeld('p', 'a', 'm', T + 600_000)).toBe(false);
});

it('credential holds double per repeat and stop at 3600000 ms', () => {
  const g = new UsageLimitGate();
  const holds = [1, 2, 3, 4, 7].map((repeats) => g.register('p', 'a', 'm' + repeats, { kind: 'credential', repeats }, T) - T);
  expect(holds).toEqual([600_000, 1_200_000, 2_400_000, 3_600_000, 3_600_000]);
});

it('a known reset holds until the reset plus the 30000 ms grace', () => {
  const g = new UsageLimitGate();
  expect(g.register('p', 'a', 'm', { kind: 'known-reset', resetAt: 2_000_000 }, T)).toBe(2_030_000);
});

it('missing reset polls at most every 900000 ms; a known reset polls at reset plus grace', () => {
  expect(USAGE_GATE.missingResetPollMaxMs).toBe(900_000);
  expect(UsageLimitGate.pollDelayMs(T)).toBe(900_000);
  expect(UsageLimitGate.pollDelayMs(T, T + 10_000)).toBe(40_000);
  expect(UsageLimitGate.pollDelayMs(T, T - 5_000)).toBe(25_000); // still inside the grace
  expect(UsageLimitGate.pollDelayMs(T, T - 40_000)).toBe(0); // grace passed: poll now
});

it('a renewed credential wakes only that account held for credentials', () => {
  const g = new UsageLimitGate();
  g.register('p', 'a1', 'm1', { kind: 'credential', repeats: 3 }, T);
  g.register('p', 'a1', 'm2', { kind: 'failed-model' }, T);
  g.register('p', 'a2', 'm1', { kind: 'credential', repeats: 1 }, T);
  expect(g.renewCredential('p', 'a1')).toBe(1);
  expect(g.isHeld('p', 'a1', 'm1', T)).toBe(false);
  expect(g.isHeld('p', 'a1', 'm2', T)).toBe(true);
  expect(g.isHeld('p', 'a2', 'm1', T)).toBe(true);
});

it('repeated credential failures on one tuple double the hold, and renewal starts the count again', () => {
  const g = new UsageLimitGate();
  const holds = [1, 2, 3].map((n) => g.registerCredentialFailure('p', 'a', 'm', T + n * 10) - (T + n * 10));
  expect(holds).toEqual([600_000, 1_200_000, 2_400_000]);
  g.renewCredential('p', 'a');
  expect(g.registerCredentialFailure('p', 'a', 'm', T) - T).toBe(600_000);
});
