import { it, expect } from 'vitest';
import {
  STARTUP_PROGRESS_WINDOW,
  STARTUP_PROGRESS_DELAY_MS,
  startupProgress,
} from '../shared/startup-progress';

// Spec file 00, row 51 (Startup Database Integrity Check Window): a small borderless progress window
// (440x220) appears when startup database validation has run for one second, and closes when it ends.
it('uses the spec size, borderless frame and one-second delay', () => {
  expect(STARTUP_PROGRESS_WINDOW).toEqual({ width: 440, height: 220, frame: false });
  expect(STARTUP_PROGRESS_DELAY_MS).toBe(1000);
});

function harness() {
  const log: string[] = [];
  let pending: { fn: () => void; at: number } | undefined;
  let now = 0;
  const controller = startupProgress({
    setTimer: (fn, ms) => {
      pending = { fn, at: now + ms };
      log.push('timer:' + ms);
      return 1;
    },
    clearTimer: () => {
      pending = undefined;
      log.push('clear');
    },
    show: () => log.push('show'),
    close: () => log.push('close'),
  });
  return {
    controller,
    log,
    advance(ms: number) {
      now += ms;
      if (pending && now >= pending.at) {
        const fire = pending.fn;
        pending = undefined;
        fire();
      }
    },
  };
}

it('shows the window only after one second of validation and closes it when validation ends', () => {
  const h = harness();
  h.controller.begin();
  h.advance(999);
  expect(h.log).not.toContain('show');
  h.advance(1);
  expect(h.log).toContain('show');
  h.controller.end();
  expect(h.log.slice(-1)).toEqual(['close']);
});

it('never shows the window when validation finishes inside one second', () => {
  const h = harness();
  h.controller.begin();
  h.advance(200);
  h.controller.end();
  h.advance(5000);
  expect(h.log).not.toContain('show');
  expect(h.log).not.toContain('close');
});
