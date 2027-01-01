import { it, expect } from 'vitest';
import { RepositoryLoopGuard, mediaSemaphores, REPO_GUARD } from '../server/repo-loop-guard';

// Spec file 01 row 91 (AUD-01-091): at most 3 automated runs per repository issue or PR inside a 10-minute sliding
// window; self-initiated bot events are suppressed for 60 minutes. Media work: 4 credit tasks, 2 subscription tasks.
it('the guard limits match the spec', () => {
  expect(REPO_GUARD).toEqual({ runsPerTarget: 3, windowMs: 600000, selfSuppressMs: 3600000 });
});

it('the fourth automated run inside 10 minutes is refused; a run ages out after the window', () => {
  const g = new RepositoryLoopGuard();
  expect([0, 1000, 2000].map((t) => g.allowRun('repo#7', t))).toEqual([true, true, true]);
  expect(g.allowRun('repo#7', 3000)).toBe(false);
  expect(g.allowRun('repo#8', 3000)).toBe(true);
  expect(g.allowRun('repo#7', 600000 + 1)).toBe(true);
});

it('self-initiated bot events are suppressed for 60 minutes after the bot acted on the target', () => {
  const g = new RepositoryLoopGuard();
  g.botActed('repo#7', 0);
  expect(g.suppressesSelfEvent('repo#7', 3599999)).toBe(true);
  expect(g.suppressesSelfEvent('repo#7', 3600000)).toBe(false);
  expect(g.suppressesSelfEvent('repo#9', 1000)).toBe(false);
});

it('media work has 4 credit-task permits and 2 subscription-task permits', async () => {
  const { credit, subscription } = mediaSemaphores();
  const held = await Promise.all([credit.acquire(), credit.acquire(), credit.acquire(), credit.acquire()]);
  let fifth = false;
  credit.acquire().then(() => (fifth = true));
  await Promise.resolve();
  expect(fifth).toBe(false);
  held.forEach((release) => release());
  const sub = [await subscription.acquire(), await subscription.acquire()];
  let third = false;
  subscription.acquire().then(() => (third = true));
  await Promise.resolve();
  expect(third).toBe(false);
  sub.forEach((release) => release());
});
