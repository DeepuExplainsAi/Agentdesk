import { it, expect, vi, afterEach } from 'vitest';
import { watchIdleRestart } from '../server/idle-restart-watch';
import { IDLE_POLL_MS } from '../server/idle-restart';

// Spec file 01, section 8.9: the idle-restart coordinator polls every 5 s until every barrier is clear, then restarts.
// A hosted install is forced once the 24 h bound (plus jitter) is reached.
afterEach(() => vi.useRealTimers());

it('polls every 5 s', () => {
  expect(IDLE_POLL_MS).toBe(5000);
});

it('restarts on the first poll where no barrier is open, and stops', () => {
  vi.useFakeTimers();
  let open: string[] = ['active-agent-turn'];
  const restart = vi.fn();
  const stop = watchIdleRestart({ barriers: () => open, hosted: false, jitterMs: 0, onRestart: restart, now: () => Date.now() });
  vi.advanceTimersByTime(10000);
  expect(restart).not.toHaveBeenCalled();
  open = [];
  vi.advanceTimersByTime(IDLE_POLL_MS);
  expect(restart).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(20000);
  expect(restart).toHaveBeenCalledTimes(1);
  stop();
});

it('a stopped watcher never restarts', () => {
  vi.useFakeTimers();
  const restart = vi.fn();
  const stop = watchIdleRestart({ barriers: () => [], hosted: false, jitterMs: 0, onRestart: restart, now: () => Date.now() });
  stop();
  vi.advanceTimersByTime(60000);
  expect(restart).not.toHaveBeenCalled();
});

it('a hosted install is forced after 24 h plus jitter while a barrier stays open', () => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  const restart = vi.fn();
  const stop = watchIdleRestart({
    barriers: () => ['provider-cli-subprocess'],
    hosted: true,
    jitterMs: 60000,
    onRestart: restart,
    now: () => Date.now(),
  });
  vi.advanceTimersByTime(24 * 60 * 60 * 1000 + 60000 - 5000);
  expect(restart).not.toHaveBeenCalled();
  vi.advanceTimersByTime(10000);
  expect(restart).toHaveBeenCalledTimes(1);
  stop();
});
