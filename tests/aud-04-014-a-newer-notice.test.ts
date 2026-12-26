import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Store, NewerDatabaseError } from '../server/db';

// Spec file 04 (Detection, AUD-04-014-A): a schema version newer than the binary supports aborts initialization with a
// newer-schema notice that states nothing was read or changed. The notice names both versions.
it('the newer-schema notice names both versions and states that nothing was read or changed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-newer-notice-'));
  try {
    new Store(dir).close();
    const raw = new DatabaseSync(join(dir, 'agentdesk.db'));
    raw.prepare('INSERT INTO migrations VALUES(?,?)').run(35, 1);
    raw.close();
    let error: unknown;
    try {
      new Store(dir);
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(NewerDatabaseError);
    const message = (error as Error).message;
    expect(message).toContain('35');
    expect(message).toContain('34');
    expect(message).toContain('nothing was read or changed');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
