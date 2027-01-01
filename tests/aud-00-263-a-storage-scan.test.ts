import { it, expect, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanStorageUsage } from '../server/storage-scan';

// Spec file 00 row 263 (AUD-00-263): on demand, scan workspace folders, attachments, caches and runtime binaries.
// Each named root reports its total bytes and file count. Symbolic links are counted as links, never followed.
// A root that does not exist reports as missing with zero bytes.
const posix = process.platform !== 'win32';
let dir = '';
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = '';
});

it('sums bytes and files under each named root, without following links', () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-scan-'));
  const attachments = join(dir, 'attachments');
  mkdirSync(join(attachments, 'nested'), { recursive: true });
  writeFileSync(join(attachments, 'a.bin'), Buffer.alloc(100));
  writeFileSync(join(attachments, 'nested', 'b.bin'), Buffer.alloc(50));
  const outside = join(dir, 'outside');
  mkdirSync(outside);
  writeFileSync(join(outside, 'big.bin'), Buffer.alloc(10_000));
  if (posix) symlinkSync(outside, join(attachments, 'link'));

  const result = scanStorageUsage([
    { name: 'attachments', path: attachments },
    { name: 'caches', path: join(dir, 'missing-caches') },
  ]);
  const attach = result.find((r) => r.name === 'attachments')!;
  expect(attach.missing).toBe(false);
  expect(attach.files).toBe(2);
  expect(attach.bytes).toBe(150);
  expect(result.find((r) => r.name === 'caches')).toEqual({ name: 'caches', missing: true, bytes: 0, files: 0 });
});
