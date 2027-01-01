// AUD-04-044-A: installed vs managed resolution. The system-installed tool wins only when the user chose it, or when it is
// complete and at least as new as the managed copy. A hung system binary always falls back to the managed copy.
import { describe, it, expect } from 'vitest';
import { resolveTool, compareVersions } from '../server/tool-resolution';

describe('compareVersions', () => {
  it('compares dotted numeric versions', () => {
    expect(compareVersions('1.10.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareVersions('2.0', '2.0.0')).toBe(0);
    expect(compareVersions('1.2.3', '1.2.4')).toBeLessThan(0);
  });
});

const base = { system: { version: '2.0.0', complete: true }, managedVersion: '2.0.0', explicitlyChosen: false, hung: false };

describe('installed vs managed resolution', () => {
  it('prefers an explicitly chosen system tool even when it is older or incomplete', () => {
    expect(resolveTool({ ...base, explicitlyChosen: true, system: { version: '1.0.0', complete: false } })).toBe('system');
  });

  it('prefers a complete system tool that is at least as new as the managed copy', () => {
    expect(resolveTool({ ...base, managedVersion: '1.9.0' })).toBe('system');
    expect(resolveTool({ ...base, managedVersion: '2.0.0' })).toBe('system');
  });

  it('prefers the managed copy when the system tool is older', () => {
    expect(resolveTool({ ...base, system: { version: '1.9.0', complete: true }, managedVersion: '2.0.0' })).toBe('managed');
  });

  it('prefers the managed copy when the system tool is incomplete', () => {
    expect(resolveTool({ ...base, system: { version: '3.0.0', complete: false } })).toBe('managed');
  });

  it('uses the managed copy immediately when the system binary is marked hung, even if chosen', () => {
    expect(resolveTool({ ...base, explicitlyChosen: true, hung: true })).toBe('managed');
  });
});
