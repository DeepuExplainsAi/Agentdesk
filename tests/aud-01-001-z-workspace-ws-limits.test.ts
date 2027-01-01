import { it, expect } from 'vitest';
import {
  WS_FRAME_THRESHOLD_BYTES,
  SNAPSHOT_THROTTLE_MS,
  TYPING_EXPIRY_MS,
  SESSION_ACTIVITY_LIMIT,
  SESSION_ACTIVITY_WINDOW_MS,
  frameNeedsSplit,
  snapshotDue,
  typingExpired,
  SessionActivity,
} from '../server/workspace-ws-limits';

// Spec file 01, section 6.1 row 1: the team workspace WebSocket uses a 262 KiB frame threshold, a 1 s snapshot
// throttle, 5 s typing expiry, and a session activity cap of 200 per hour. Decision (task_plan.md): a frame above the
// threshold is split into pieces; it is not dropped.
it('uses the spec values', () => {
  expect(WS_FRAME_THRESHOLD_BYTES).toBe(262144);
  expect(SNAPSHOT_THROTTLE_MS).toBe(1000);
  expect(TYPING_EXPIRY_MS).toBe(5000);
  expect(SESSION_ACTIVITY_LIMIT).toBe(200);
  expect(SESSION_ACTIVITY_WINDOW_MS).toBe(3600000);
});

it('a frame of exactly the threshold is sent whole; one byte more is split', () => {
  expect(frameNeedsSplit(262144)).toBe(false);
  expect(frameNeedsSplit(262145)).toBe(true);
});

it('a snapshot is due 1 s after the last one, not before', () => {
  expect(snapshotDue(0, 999)).toBe(false);
  expect(snapshotDue(0, 1000)).toBe(true);
});

it('typing expires after 5 s, not before', () => {
  expect(typingExpired(0, 5000)).toBe(false);
  expect(typingExpired(0, 5001)).toBe(true);
});

it('allows 200 activities per session per hour and refuses the 201st', () => {
  const s = new SessionActivity();
  for (let i = 0; i < 200; i++) expect(s.record('sess', i)).toBe(true);
  expect(s.record('sess', 201)).toBe(false);
  expect(s.record('other', 201)).toBe(true);
});

it('the activity window slides: an hour later the session can act again', () => {
  const s = new SessionActivity();
  for (let i = 0; i < 200; i++) s.record('sess', 0);
  expect(s.record('sess', 3600000 - 1)).toBe(false);
  expect(s.record('sess', 3600000 + 1)).toBe(true);
});
