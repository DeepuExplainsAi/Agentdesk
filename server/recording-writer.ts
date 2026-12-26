// Spec file 01 row 73 (AUD-01-025-B): encoded recording chunks are appended to disk in arrival order, one write at a time, under
// the one-permit lock from recording-limits.ts. The writer counts bytes and refuses chunks after close.
import { appendFile, writeFile } from 'node:fs/promises';
import { OnePermitLock } from './recording-limits';

export class RecordingFileWriter {
  private lock = new OnePermitLock();
  private written = 0;
  private closed = false;
  private created: Promise<void> | null = null;

  constructor(private readonly path: string) {}

  async append(chunk: Buffer): Promise<void> {
    if (this.closed) throw new Error('Recording writer is closed');
    const release = await this.lock.acquire();
    try {
      if (this.closed) throw new Error('Recording writer is closed');
      if (!this.created) this.created = writeFile(this.path, Buffer.alloc(0));
      await this.created;
      await appendFile(this.path, chunk);
      this.written += chunk.length;
    } finally {
      release();
    }
  }

  async close(): Promise<number> {
    const release = await this.lock.acquire();
    try {
      this.closed = true;
      return this.written;
    } finally {
      release();
    }
  }
}
