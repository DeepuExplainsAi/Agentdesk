import { it, expect } from 'vitest';
import { DebuggerLeases, FRAME_LIMITS } from '../server/debugger-leases';

// AUD-01-015-A: a per-tab reference-counted debugger lease. Instrumentation stays attached while a lease is held or a
// hold (dialog listener, geolocation override, retained capture) is set, and detaches when idle. Frames: at most 12
// nested sub-frames and 8 levels of nesting; a closed frame prunes its child frames.
it('names the frame limits from the spec', () => {
  expect(FRAME_LIMITS).toEqual({ subFrames: 12, nestingLevels: 8 });
});

it('stays attached while any lease or hold is active and detaches when idle', () => {
  const leases = new DebuggerLeases();
  expect(leases.attached()).toBe(false);
  const a = leases.acquire();
  const b = leases.acquire();
  leases.release(a);
  expect(leases.attached()).toBe(true);
  leases.release(b);
  expect(leases.attached()).toBe(false);
  leases.setHold('geolocation', true);
  expect(leases.attached()).toBe(true);
  leases.setHold('geolocation', false);
  expect(leases.attached()).toBe(false);
});

it('refuses a 13th sub-frame and a 9th nesting level, and a closed frame prunes its children', () => {
  const leases = new DebuggerLeases();
  for (let i = 0; i < 12; i++) expect(leases.addFrame(`f${i}`, 'root')).toBe(true);
  expect(leases.addFrame('f12', 'root')).toBe(false);
  const deep = new DebuggerLeases();
  let parent = 'root';
  for (let level = 1; level <= 8; level++) {
    expect(deep.addFrame(`n${level}`, parent)).toBe(true);
    parent = `n${level}`;
  }
  expect(deep.addFrame('n9', parent)).toBe(false);
  deep.removeFrame('n3');
  expect(deep.hasFrame('n4')).toBe(false);
  expect(deep.hasFrame('n2')).toBe(true);
});
