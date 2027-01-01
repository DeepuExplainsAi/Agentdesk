import { it, expect } from 'vitest';
import {
  STALL_CAPTURE,
  initialStallState,
  decideStallCapture,
  type StallState,
} from '../server/stall-capture-policy';

// Spec file 01 section 5, worker 6 (Main-Thread Stall and Memory Stack Capture): the heartbeat is polled every 250 ms.
// A capture triggers when the heartbeat has stalled for at least 3,000 ms while RSS is at least 1.5 GiB, or when RSS
// is above 3.0 GiB. A 10-minute cooldown applies between captures, and at most 3 episodes are captured.
const GIB = 1024 * 1024 * 1024;

it('declares the spec thresholds', () => {
  expect(STALL_CAPTURE).toEqual({
    pollMs: 250,
    stallMs: 3000,
    stallRssBytes: 1.5 * GIB,
    runawayRssBytes: 3.0 * GIB,
    cooldownMs: 600000,
    maxEpisodes: 3,
  });
});

it('captures a stall of at least 3,000 ms when RSS is at least 1.5 GiB', () => {
  const out = decideStallCapture(initialStallState(), {
    heartbeatAgeMs: 3000,
    rssBytes: 1.5 * GIB,
    now: 0,
  });
  expect(out.capture).toBe(true);
});

it('does not capture a stall while RSS is below 1.5 GiB', () => {
  const out = decideStallCapture(initialStallState(), {
    heartbeatAgeMs: 5000,
    rssBytes: 1.5 * GIB - 1,
    now: 0,
  });
  expect(out.capture).toBe(false);
});

it('does not capture a short stall below 3,000 ms', () => {
  const out = decideStallCapture(initialStallState(), {
    heartbeatAgeMs: 2999,
    rssBytes: 2 * GIB,
    now: 0,
  });
  expect(out.capture).toBe(false);
});

it('captures runaway memory above 3.0 GiB even without a stall, and not exactly at 3.0 GiB', () => {
  expect(
    decideStallCapture(initialStallState(), { heartbeatAgeMs: 0, rssBytes: 3.0 * GIB + 1, now: 0 })
      .capture,
  ).toBe(true);
  expect(
    decideStallCapture(initialStallState(), { heartbeatAgeMs: 0, rssBytes: 3.0 * GIB, now: 0 })
      .capture,
  ).toBe(false);
});

it('waits 10 minutes between captures', () => {
  const first = decideStallCapture(initialStallState(), {
    heartbeatAgeMs: 4000,
    rssBytes: 2 * GIB,
    now: 0,
  });
  const early = decideStallCapture(first.state, {
    heartbeatAgeMs: 4000,
    rssBytes: 2 * GIB,
    now: 599999,
  });
  expect(early.capture).toBe(false);
  const later = decideStallCapture(early.state, {
    heartbeatAgeMs: 4000,
    rssBytes: 2 * GIB,
    now: 600000,
  });
  expect(later.capture).toBe(true);
});

it('captures at most 3 episodes', () => {
  let state: StallState = initialStallState();
  let captures = 0;
  for (let i = 0; i < 5; i++) {
    const out = decideStallCapture(state, {
      heartbeatAgeMs: 4000,
      rssBytes: 2 * GIB,
      now: i * 600000,
    });
    if (out.capture) captures++;
    state = out.state;
  }
  expect(captures).toBe(3);
});
