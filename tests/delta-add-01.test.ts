import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it, expect, afterEach } from 'vitest';
import { PreferenceFile } from '../server/preference-files';
import { backgroundCompactionFromPreferences, backgroundCompactionStep } from '../server/background-compaction';

// 0.96.7 delta (DLT-ADD-01): background compaction toggle, default off, preparing at 65 percent fill.
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
function dir() {
  const d = mkdtempSync(join(tmpdir(), 'ad-bgcompact-'));
  dirs.push(d);
  return d;
}

it('is off when no preference was saved', () => {
  expect(backgroundCompactionFromPreferences(dir())).toEqual({ enabled: false });
});

it('reads the saved toggle and drives the 65 percent preparation step', () => {
  const d = dir();
  new PreferenceFile(d, 'background-compaction').write({ enabled: true });
  const settings = backgroundCompactionFromPreferences(d);
  expect(settings.enabled).toBe(true);
  expect(backgroundCompactionStep({ ...settings, fill: 0.65, failedPrepares: 0 })).toBe('prepare');
  expect(backgroundCompactionStep({ ...settings, fill: 0.64, failedPrepares: 0 })).toBe('wait');
});

it('stays off after the toggle is switched back off', () => {
  const d = dir();
  new PreferenceFile(d, 'background-compaction').write({ enabled: true });
  new PreferenceFile(d, 'background-compaction').write({ enabled: false });
  expect(backgroundCompactionFromPreferences(d).enabled).toBe(false);
});
