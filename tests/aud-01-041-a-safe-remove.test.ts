import { it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { safeRemoveDir, OWNER_MODE } from '../server/safe-remove';

// AUD-01-041-A: deleting a workspace falls back on permission errors by restoring owner read, write and execute bits
// (0700) recursively, then retrying. The backoff delays between retries are not named in the spec, so the caller
// supplies them.
it('names the owner mode as 0700', () => {
  expect(OWNER_MODE).toBe(0o700);
});

it('removes a tree whose subfolder was made read-only, by restoring the owner bits first', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ad-safe-remove-'));
  const dir = join(root, 'workspace');
  const sub = join(dir, 'locked');
  mkdirSync(sub, { recursive: true });
  writeFileSync(join(sub, 'note.txt'), 'x');
  chmodSync(sub, 0o500);
  chmodSync(dir, 0o500);
  await safeRemoveDir(dir, []);
  expect(existsSync(dir)).toBe(false);
});

it('removes a plain tree on the first attempt without any retry delay', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ad-safe-remove-'));
  const dir = join(root, 'plain');
  mkdirSync(join(dir, 'a'), { recursive: true });
  writeFileSync(join(dir, 'a', 'b.txt'), 'y');
  await safeRemoveDir(dir, []);
  expect(existsSync(dir)).toBe(false);
});
