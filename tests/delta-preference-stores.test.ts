import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PreferenceFile, PREFERENCE_STORES, PREFERENCE_FILE_VERSION } from '../server/preference-files';

// 0.96.7 delta (DLT-PREF-01..12): twelve dedicated, versioned local preference files. Each uses the
// same atomic write (temp file then rename) and is read back after a restart.
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-prefs-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it('registers exactly twelve stores with unique ids', () => {
  expect(PREFERENCE_STORES).toHaveLength(12);
  expect(new Set(PREFERENCE_STORES.map((s) => s.id)).size).toBe(12);
});

for (const store of PREFERENCE_STORES) {
  it(`store ${store.id} writes atomically, versioned, and reads back after a restart`, () => {
    new PreferenceFile(dir, store.id).write({ value: store.id });
    const file = join(dir, `${store.id}.pref.json`);
    expect(existsSync(file)).toBe(true);
    expect(existsSync(file + '.tmp')).toBe(false);
    expect(JSON.parse(readFileSync(file, 'utf8')).version).toBe(PREFERENCE_FILE_VERSION);
    // A new instance stands in for a restart.
    expect(new PreferenceFile(dir, store.id).read()).toEqual({ value: store.id });
  });
}

it('reads an absent store as empty', () => {
  expect(new PreferenceFile(dir, 'telemetry-disable').read()).toEqual({});
});

it('refuses a corrupt file rather than silently resetting it', () => {
  writeFileSync(join(dir, 'app-studio.pref.json'), '{not json');
  expect(() => new PreferenceFile(dir, 'app-studio').read()).toThrow();
});

it('refuses a file written by a newer version', () => {
  writeFileSync(join(dir, 'app-studio.pref.json'), JSON.stringify({ version: PREFERENCE_FILE_VERSION + 1, data: {} }));
  expect(() => new PreferenceFile(dir, 'app-studio').read()).toThrow(/newer/);
});

it('refuses an unknown store id', () => {
  expect(() => new PreferenceFile(dir, 'not-a-store' as any)).toThrow();
});
