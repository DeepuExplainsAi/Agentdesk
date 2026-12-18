import { it, expect } from 'vitest';
import { IDLE_RESTART_BARRIERS, openBarriers, restartDecision, IDLE_POLL_MS, HOSTED_DEFERRAL_MS, MAX_JITTER_MS } from '../server/idle-restart';

// Spec file 01, section 8.9: the idle-restart coordinator polls every 5 s until all 14 barriers clear. Hosted
// deferrals are bounded at 24 h, spread by up to 30 min of jitter. Decision (task_plan.md): on a hosted
// installation the restart is forced once deferral reaches 24 h plus the jitter for that restart.
it('lists the 14 barriers in spec order and polls every 5 s', () => {
  expect(IDLE_RESTART_BARRIERS).toEqual([
    'active-agent-turn',
    'queued-message-delivery',
    'background-drain-task',
    'scheduled-routine-run',
    'channel-collaboration-task',
    'provider-cli-subprocess',
    'remote-desktop-control-session',
    'live-embedded-browser-view',
    'webrtc-file-transfer',
    'agent-browser-automation',
    'concurrent-update-operation',
    'startup-initialization',
    'open-interactive-question',
    'generic-background-lock',
  ]);
  expect(IDLE_RESTART_BARRIERS).toHaveLength(14);
  expect(IDLE_POLL_MS).toBe(5000);
});

it('reports the open barriers in spec order', () => {
  expect(openBarriers(new Set(['provider-cli-subprocess', 'active-agent-turn']))).toEqual([
    'active-agent-turn',
    'provider-cli-subprocess',
  ]);
  expect(openBarriers(new Set())).toEqual([]);
});

it('waits while a barrier is open and restarts when none is', () => {
  expect(restartDecision({ open: ['active-agent-turn'], hosted: false, deferredMs: 0, jitterMs: 0 })).toBe('wait');
  expect(restartDecision({ open: [], hosted: false, deferredMs: 0, jitterMs: 0 })).toBe('restart');
});

it('bounds hosted deferral at 24 h plus jitter up to 30 min', () => {
  expect(HOSTED_DEFERRAL_MS).toBe(24 * 60 * 60 * 1000);
  expect(MAX_JITTER_MS).toBe(30 * 60 * 1000);
  const active = ['active-agent-turn'];
  expect(restartDecision({ open: active, hosted: true, deferredMs: HOSTED_DEFERRAL_MS - 1, jitterMs: 0 })).toBe('wait');
  expect(restartDecision({ open: active, hosted: true, deferredMs: HOSTED_DEFERRAL_MS, jitterMs: 10 * 60 * 1000 })).toBe('wait');
  expect(restartDecision({ open: active, hosted: true, deferredMs: HOSTED_DEFERRAL_MS + 10 * 60 * 1000, jitterMs: 10 * 60 * 1000 })).toBe('forced-restart');
});

it('refuses jitter outside 0 to 30 min', () => {
  expect(() => restartDecision({ open: [], hosted: true, deferredMs: 0, jitterMs: -1 })).toThrow(/jitter/i);
  expect(() => restartDecision({ open: [], hosted: true, deferredMs: 0, jitterMs: MAX_JITTER_MS + 1 })).toThrow(/jitter/i);
});
