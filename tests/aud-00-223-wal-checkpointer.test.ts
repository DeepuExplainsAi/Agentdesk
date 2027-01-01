import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { checkpointWal, startWalCheckpointer } from '../server/wal-checkpointer';

// Spec file 00, row 223 (Database WAL Checkpointer Worker Thread): a dedicated worker checkpoints WAL
// frames periodically without blocking the main process. It can be stopped.
function walDb() {
  const dir = mkdtempSync(join(tmpdir(), 'ad-wal-'));
  const path = join(dir, 'agentdesk.db');
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE t(id INTEGER PRIMARY KEY, v TEXT);');
  db.exec('BEGIN');
  const insert = db.prepare('INSERT INTO t(v) VALUES (?)');
  for (let i = 0; i < 500; i++) insert.run('row-' + i + '-' + 'x'.repeat(200));
  db.exec('COMMIT');
  return { dir, path, db, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

it('checkpoints the WAL in a worker and reports the frames it moved', async () => {
  const fixture = walDb();
  try {
    const outcome = await checkpointWal(fixture.path);
    expect(outcome.busy).toBe(0);
    expect(outcome.checkpointed).toBeGreaterThan(0);
    expect((fixture.db.prepare('SELECT COUNT(*) AS n FROM t').get() as any).n).toBe(500);
  } finally {
    fixture.db.close();
    fixture.cleanup();
  }
});

it('runs periodically until stopped and then stops', async () => {
  const fixture = walDb();
  try {
    let runs = 0;
    const stop = startWalCheckpointer(fixture.path, 40, () => {
      runs++;
    });
    // Wait for the worker to tick twice rather than for a fixed time, so a slow worker start under load cannot fail the run.
    const deadline = Date.now() + 5000;
    while (runs < 2 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 20));
    stop();
    const atStop = runs;
    await new Promise((r) => setTimeout(r, 150));
    expect(atStop).toBeGreaterThanOrEqual(2);
    expect(runs).toBe(atStop);
  } finally {
    fixture.db.close();
    fixture.cleanup();
  }
});

it('reports a generic failure for a file that is not a database', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-wal-bad-'));
  try {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(join(dir, 'x.db'), 'not a database'.repeat(100));
    await expect(checkpointWal(join(dir, 'x.db'))).rejects.toThrow(/checkpoint failed/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
