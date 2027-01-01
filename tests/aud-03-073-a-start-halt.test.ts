import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { START_HALT_CAUSE_DEPTH, createHaltMarker, causeChain, writeHaltMarker, readHaltMarker, clearHaltMarker } from '../server/start-halt';

// AUD-03-073-A: the startup halt marker. Schema version 1, atomic JSON. Reason is one of two values: a newer database
// version, or a startup failure. The error cause chain is kept to depth 8.
it('the cause chain depth is 8', () => {
  expect(START_HALT_CAUSE_DEPTH).toBe(8);
});

it('a halt marker records the reason, the app version, the time and the cause chain', () => {
  const err = new Error('outer', { cause: new Error('inner') });
  const m = createHaltMarker({ reason: 'startup-failed', appVersion: '1.0.0', now: 99, error: err });
  expect(m).toMatchObject({ schemaVersion: 1, reason: 'startup-failed', appVersion: '1.0.0', haltedAt: 99 });
  expect(m.causes[0]).toContain('outer');
  expect(m.causes[1]).toContain('inner');
});

it('the cause chain stops at depth 8', () => {
  let e: Error | undefined = undefined;
  for (let i = 0; i < 12; i++) e = new Error('e' + i, e ? { cause: e } : undefined);
  expect(causeChain(e!)).toHaveLength(8);
});

it('a newer database version is a valid reason; an unknown reason is refused', () => {
  expect(createHaltMarker({ reason: 'newer-database', appVersion: '1.0.0', now: 1 }).reason).toBe('newer-database');
  expect(() => createHaltMarker({ reason: 'other' as any, appVersion: '1.0.0', now: 1 })).toThrow();
});

it('writes, reads back and clears the halt marker', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-start-halt-'));
  try {
    const file = join(dir, 'start-halt.json');
    const m = createHaltMarker({ reason: 'newer-database', appVersion: '1.0.0', now: 7 });
    writeHaltMarker(file, m);
    expect(readHaltMarker(file)).toEqual(m);
    clearHaltMarker(file);
    expect(readHaltMarker(file)).toBeNull();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
