import { it, expect } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RecordingFileWriter } from '../server/recording-writer';

// AUD-01-027-A (proof test): encoded chunks flush sequentially through the one-permit lock. Chunks started together
// land on disk in the order they were submitted, with no interleaving.
it('chunks submitted concurrently land on disk in submission order without interleaving', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-flush-'));
  try {
    const path = join(dir, 'rec.webm');
    const writer = new RecordingFileWriter(path);
    const chunks = Array.from({ length: 40 }, (_, i) => Buffer.alloc(3000 + i, 65 + (i % 26)));
    await Promise.all(chunks.map((c) => writer.append(c)));
    expect(await writer.close()).toBe(chunks.reduce((n, c) => n + c.length, 0));
    expect(readFileSync(path).equals(Buffer.concat(chunks))).toBe(true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
