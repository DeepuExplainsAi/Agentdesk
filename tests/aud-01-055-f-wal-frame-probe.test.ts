import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { walFrameCount } from '../server/wal-frame-probe';
import { createCheckpointLoop } from '../server/wal-checkpoint-loop';

// Spec file 01 row 2 (AUD-01-055), slice F: the WAL frame and page counts come from the database file. The probe reads
// the WAL header (32 bytes, page size at bytes 8 to 11) and the file size; it does not run a checkpoint.
it('a missing WAL file has zero frames', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-walprobe-'));
  try {
    expect(walFrameCount(join(dir, 'agentdesk.db-wal'))).toBe(0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the probe counts the frames in a real WAL file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-walprobe-'));
  try {
    const path = join(dir, 'agentdesk.db');
    const db = new DatabaseSync(path);
    db.exec('PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0; CREATE TABLE t (v TEXT);');
    for (let i = 0; i < 50; i++) db.exec(`INSERT INTO t VALUES ('${'x'.repeat(3000)}')`);
    const walPath = path + '-wal';
    const size = statSync(walPath).size;
    const header = readFileSync(walPath).subarray(0, 32);
    const pageSize = header.readUInt32BE(8) || 65536;
    const expected = Math.floor((size - 32) / (24 + pageSize));
    expect(expected).toBeGreaterThan(0);
    expect(walFrameCount(walPath)).toBe(expected);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the loop passes the probed frame count to the trigger, so 2,000 frames run a pass with no commits', async () => {
  let passes = 0;
  let now = 0;
  const loop = createCheckpointLoop({
    now: () => now,
    runPass: async () => {
      passes += 1;
    },
    frames: () => 2000,
  });
  now = 5000;
  expect(await loop.tick()).toBe('ran');
  expect(passes).toBe(1);
});

it('the server starts the checkpoint loop with the WAL path, so the probe reads the real file', () => {
  const index = readFileSync(join(__dirname, '../server/index.ts'), 'utf8');
  expect(index).toMatch(/startCheckpointLoop\(core\.store, \{[\s\S]*walPath:\s*join\(dir, 'agentdesk\.db-wal'\)/);
});
