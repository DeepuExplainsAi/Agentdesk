// AUD-04-010-A: fatal installation corruption. Log a notice to stderr. Headless Linux exits at once with code 1. The
// desktop path shows a native dialog offering a fresh installer or close, and exits cleanly with code 1.
import { describe, it, expect } from 'vitest';
import { fatalCorruptionOutcome } from '../server/fatal-corruption';

describe('fatal installation corruption', () => {
  it('always writes a notice to stderr', () => {
    expect(fatalCorruptionOutcome({ headless: true }).stderr).toMatch(/corrupt/i);
    expect(fatalCorruptionOutcome({ headless: false }).stderr).toMatch(/corrupt/i);
  });

  it('headless exits immediately with code 1 and no dialog', () => {
    const o = fatalCorruptionOutcome({ headless: true });
    expect(o.exitCode).toBe(1);
    expect(o.dialog).toBeNull();
  });

  it('desktop shows the native dialog with fresh installer or close, then exits cleanly with code 1', () => {
    const o = fatalCorruptionOutcome({ headless: false });
    expect(o.exitCode).toBe(1);
    expect(o.dialog).toEqual({ buttons: ['Download fresh installer', 'Close'], openDownloadIf: 'Download fresh installer' });
  });
});
