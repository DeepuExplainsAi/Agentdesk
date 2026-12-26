import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkDatabaseIntegrityWithProgress } from '../server/db-integrity';

// Spec file 01, section 8.9 row 1 (AUD-01-054): the spinner window is raised after 1,000 ms. Here the timer is injected:
// the test fires the 1,000 ms timer while the check is still in progress (it is a real worker on a non-database file), and
// checks that the window is shown and then closed when the check ends.
it('shows the spinner window when the timer fires while the check runs, and closes it when the check ends', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-054b-'));
  try {
    const path = join(dir, 'agentdesk.db');
    writeFileSync(path, 'not a database '.repeat(100));
    const calls: string[] = [];
    let armed: { fn: () => void; ms: number } | null = null;
    const timers = {
      setTimer: (fn: () => void, ms: number) => {
        armed = { fn, ms };
        return 1;
      },
      clearTimer: () => calls.push('clear'),
    };
    const pending = checkDatabaseIntegrityWithProgress(
      path,
      { show: () => calls.push('show'), close: () => calls.push('close') },
      timers,
    );
    expect(armed).not.toBeNull();
    expect((armed as unknown as { ms: number }).ms).toBe(1000);
    (armed as unknown as { fn: () => void }).fn();
    const outcome = await pending;
    expect(outcome.ok).toBe(false);
    // The end of the check clears the timer, then closes the window if it was shown.
    expect(calls).toEqual(['show', 'clear', 'close']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
