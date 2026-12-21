import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { nextSessionStatus, recordSessionEvent, SESSION_FAILED_AFTER_ERRORS } from '../server/session-state';

// Spec file 03, row 113 (AUD-03-113): provider session states Active, Inactive and Failed. Two consecutive
// turn errors move an active session to Failed. Decisions: a successful turn resets the error count;
// a Failed or Inactive session ignores turn results; only an explicit reactivate returns it to Active.
it('two consecutive turn errors move an active session to failed', () => {
  expect(SESSION_FAILED_AFTER_ERRORS).toBe(2);
  let s = nextSessionStatus(undefined, 'turn-error');
  expect(s).toEqual({ state: 'active', consecutiveErrors: 1 });
  s = nextSessionStatus(s, 'turn-error');
  expect(s).toEqual({ state: 'failed', consecutiveErrors: 2 });
});

it('a success between errors resets the count, so the session stays active', () => {
  let s = nextSessionStatus(undefined, 'turn-error');
  s = nextSessionStatus(s, 'turn-ok');
  expect(s).toEqual({ state: 'active', consecutiveErrors: 0 });
  s = nextSessionStatus(s, 'turn-error');
  expect(s.state).toBe('active');
});

it('a failed session ignores turn results until reactivated', () => {
  const failed = { state: 'failed' as const, consecutiveErrors: 2 };
  expect(nextSessionStatus(failed, 'turn-ok')).toEqual(failed);
  expect(nextSessionStatus(failed, 'turn-error')).toEqual(failed);
  expect(nextSessionStatus(failed, 'reactivate')).toEqual({ state: 'active', consecutiveErrors: 0 });
});

it('deactivate makes a session inactive, and reactivate brings it back', () => {
  let s = nextSessionStatus(undefined, 'deactivate');
  expect(s.state).toBe('inactive');
  expect(nextSessionStatus(s, 'turn-error').state).toBe('inactive');
  s = nextSessionStatus(s, 'reactivate');
  expect(s.state).toBe('active');
});

let dir: string;
let store: Store;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-session-state-'));
  store = new Store(dir);
});
afterEach(() => {
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('records the state on the runner session record', () => {
  const ref = { id: 'a1-c1', agentId: 'a1', conversationId: 'c1' };
  recordSessionEvent(store, ref, 'turn-error');
  recordSessionEvent(store, ref, 'turn-error');
  const row = store.get<any>('runnerSessions', 'a1-c1');
  expect(row.state).toBe('failed');
  expect(row.consecutiveErrors).toBe(2);
  expect(row.agentId).toBe('a1');
});

it('the runner reports each external turn outcome, and skips cancelled turns', () => {
  const src = readFileSync('server/runner.ts', 'utf8');
  expect(src).toMatch(/recordSessionEvent\(core\.store, sessionRef, completed \? 'turn-ok' : 'turn-error'\)/);
  expect(src).toMatch(/if \(!signal\?\.aborted\)/);
});
