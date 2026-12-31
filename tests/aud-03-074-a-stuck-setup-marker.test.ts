import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readStuckSetupMarker, stuckSetupAction, recordForcedRestart } from '../server/stuck-setup-marker';

// AUD-03-074-A: the stuck-setup restart marker. Schema version 1, atomic JSON. It stores the OS boot identifier of
// the last forced self-restart, so a headless setup stall restarts the server at most once per boot session.
it('a missing or corrupt marker reads as no restart recorded', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-stuck-setup-'));
  try {
    const file = join(dir, 'stuck-setup.json');
    expect(readStuckSetupMarker(file)).toEqual({ schemaVersion: 1, restartedBootId: null });
    writeFileSync(file, '{not json');
    expect(readStuckSetupMarker(file).restartedBootId).toBeNull();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a setup stall past 15 minutes restarts once per boot session', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-stuck-setup-'));
  try {
    const file = join(dir, 'stuck-setup.json');
    const base = { startedAt: 0, ready: false, bootId: 'boot-1' };
    expect(stuckSetupAction(file, { ...base, now: 14 * 60_000 })).toBe('wait');
    expect(stuckSetupAction(file, { ...base, now: 16 * 60_000 })).toBe('restart');
    recordForcedRestart(file, 'boot-1');
    expect(readStuckSetupMarker(file).restartedBootId).toBe('boot-1');
    expect(stuckSetupAction(file, { ...base, now: 30 * 60_000 })).toBe('none');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a new boot identifier allows one more forced restart', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-stuck-setup-'));
  try {
    const file = join(dir, 'stuck-setup.json');
    recordForcedRestart(file, 'boot-1');
    expect(stuckSetupAction(file, { startedAt: 0, now: 20 * 60_000, ready: false, bootId: 'boot-2' })).toBe('restart');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
