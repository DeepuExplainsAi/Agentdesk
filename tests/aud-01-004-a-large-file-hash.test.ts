import { it, expect, beforeAll, afterAll } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  hashFile,
  Semaphore,
  LARGE_FILE_HASH_MIN_BYTES,
  HASH_WORKER_PERMITS,
} from '../server/large-file-hash';

// Spec file 01 section 5, worker 5: SHA-256 for attachments of 4 MiB or more runs in a worker with a 2-permit
// semaphore; smaller files hash inline; a worker error falls back to inline hashing.
let dir: string;
const expected = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-hash-'));
});
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

function fileOf(name: string, bytes: number): { path: string; buf: Buffer } {
  const buf = Buffer.alloc(bytes, 7);
  for (let i = 0; i < bytes; i += 4099) buf[i] = i & 0xff;
  const path = join(dir, name);
  writeFileSync(path, buf);
  return { path, buf };
}

it('declares the 4 MiB threshold and 2 permits', () => {
  expect(LARGE_FILE_HASH_MIN_BYTES).toBe(4194304);
  expect(HASH_WORKER_PERMITS).toBe(2);
});

it('hashes a file of 4 MiB or more in a worker and matches the SHA-256 digest', async () => {
  const { path, buf } = fileOf('large.bin', 5 * 1024 * 1024);
  const out = await hashFile(path);
  expect(out.mode).toBe('worker');
  expect(out.digest).toBe(expected(buf));
});

it('hashes a file smaller than 4 MiB inline and matches the SHA-256 digest', async () => {
  const { path, buf } = fileOf('small.bin', 1024 * 1024);
  const out = await hashFile(path);
  expect(out.mode).toBe('inline');
  expect(out.digest).toBe(expected(buf));
});

it('falls back to inline hashing when the worker fails, with the same digest', async () => {
  const { path, buf } = fileOf('fallback.bin', 5 * 1024 * 1024);
  const out = await hashFile(path, {
    worker: async () => {
      throw new Error('worker crashed');
    },
  });
  expect(out.mode).toBe('inline');
  expect(out.digest).toBe(expected(buf));
});

it('lets at most two workers run at once; a third waits for a permit', async () => {
  const sem = new Semaphore(2);
  const a = await sem.acquire();
  await sem.acquire();
  let third = false;
  const pending = sem.acquire().then((release) => {
    third = true;
    return release;
  });
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(third).toBe(false);
  a();
  const release = await pending;
  expect(third).toBe(true);
  release();
});
