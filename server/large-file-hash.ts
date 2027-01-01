// Spec file 01 section 5, worker 5 (AUD-01-004-A): SHA-256 digests. Files of 4 MiB or more stream in a worker thread
// under a 2-permit semaphore; smaller files hash inline; a worker error falls back to inline hashing.
import { Worker } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { createReadStream, statSync } from 'node:fs';

export const LARGE_FILE_HASH_MIN_BYTES = 4 * 1024 * 1024;
export const HASH_WORKER_PERMITS = 2;

/** Counting semaphore. acquire() resolves with a release function; a release hands the permit to the next waiter. */
export class Semaphore {
  private free: number;
  private waiting: Array<() => void> = [];
  constructor(permits: number) {
    this.free = permits;
  }
  acquire(): Promise<() => void> {
    return new Promise((resolve) => {
      const grant = () => {
        let released = false;
        resolve(() => {
          if (released) return;
          released = true;
          const next = this.waiting.shift();
          if (next) next();
          else this.free++;
        });
      };
      if (this.free > 0) {
        this.free--;
        grant();
      } else {
        this.waiting.push(grant);
      }
    });
  }
}

const permits = new Semaphore(HASH_WORKER_PERMITS);

const WORKER_SOURCE = [
  "const { parentPort, workerData } = require('node:worker_threads');",
  "const { createHash } = require('node:crypto');",
  "const { createReadStream } = require('node:fs');",
  "const hash = createHash('sha256');",
  'const stream = createReadStream(workerData.path);',
  "stream.on('data', (chunk) => hash.update(chunk));",
  "stream.on('error', (err) => parentPort.postMessage({ error: String(err.message) }));",
  "stream.on('end', () => parentPort.postMessage({ digest: hash.digest('hex') }));",
].join('\n');

function inlineHash(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(path);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

function workerHash(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_SOURCE, { eval: true, workerData: { path } });
    let settled = false;
    worker.on('message', (msg: { digest?: string; error?: string }) => {
      if (settled) return;
      settled = true;
      if (msg.digest) resolve(msg.digest);
      else reject(new Error(msg.error || 'hash worker failed'));
    });
    worker.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
    worker.on('exit', (code) => {
      if (settled) return;
      settled = true;
      reject(new Error(`hash worker exited with ${code}`));
    });
  });
}

export async function hashFile(
  path: string,
  options: { worker?: (path: string) => Promise<string> } = {},
): Promise<{ digest: string; mode: 'worker' | 'inline' }> {
  const size = statSync(path).size;
  if (size < LARGE_FILE_HASH_MIN_BYTES) return { digest: await inlineHash(path), mode: 'inline' };
  const release = await permits.acquire();
  try {
    const digest = await (options.worker ?? workerHash)(path);
    return { digest, mode: 'worker' };
  } catch {
    return { digest: await inlineHash(path), mode: 'inline' };
  } finally {
    release();
  }
}
