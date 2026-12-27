import { it, expect } from 'vitest';
import { PermissionPromptTracker, GEOLOCATION_IDLE_DENY_MS } from '../server/permission-prompts';

// AUD-04-073-A: a geolocation permission prompt auto-denies after 600000 ms of user inactivity.
// Activity on the prompt (touch) restarts the idle clock. Answered prompts are never denied again.
it('the idle deny window is 600000 ms', () => {
  expect(GEOLOCATION_IDLE_DENY_MS).toBe(600_000);
});

it('a prompt left idle for 10 minutes is denied, and one still inside the window is not', () => {
  const tracker = new PermissionPromptTracker();
  tracker.open('geo-1', 'geolocation', 0);
  tracker.open('geo-2', 'geolocation', 0);
  tracker.touch('geo-2', 599_999);
  expect(tracker.sweep(600_000)).toEqual(['geo-1']);
  expect(tracker.status('geo-1')).toBe('denied');
  expect(tracker.status('geo-2')).toBe('pending');
  expect(tracker.sweep(600_000 + 599_998)).toEqual([]);
  expect(tracker.sweep(600_000 + 599_999 + 1)).toEqual(['geo-2']);
});

it('an answered prompt is not auto-denied', () => {
  const tracker = new PermissionPromptTracker();
  tracker.open('geo-1', 'geolocation', 0);
  tracker.answer('geo-1', 'allowed');
  expect(tracker.sweep(GEOLOCATION_IDLE_DENY_MS * 10)).toEqual([]);
  expect(tracker.status('geo-1')).toBe('allowed');
});

it('only geolocation prompts auto-deny on idle; other kinds stay pending', () => {
  const tracker = new PermissionPromptTracker();
  tracker.open('cam-1', 'camera', 0);
  expect(tracker.sweep(GEOLOCATION_IDLE_DENY_MS * 2)).toEqual([]);
  expect(tracker.status('cam-1')).toBe('pending');
});
