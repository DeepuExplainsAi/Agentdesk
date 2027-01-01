import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

const fixture = vi.hoisted(() => ({ close: vi.fn() }));
vi.mock('node:sqlite', () => ({
  DatabaseSync: class {
    exec() {
      throw new Error('fixture database open failure');
    }
    close() {
      fixture.close();
    }
  },
}));

it('closes a database handle when startup initialization fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-db-cleanup-'));
  try {
    expect(() => new Store(dir)).toThrow('fixture database open failure');
    expect(fixture.close).toHaveBeenCalledOnce();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
