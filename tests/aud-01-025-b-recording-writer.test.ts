import { it, expect } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RecordingFileWriter } from '../server/recording-writer';

// Spec file 01 row 73 (AUD-01-025), slice B: encoded media chunks flush to disk in arrival order through the one-permit lock.
// The writer counts the bytes it has written and refuses chunks after close.
it('chunks written concurrently reach the file in arrival order, byte for byte', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-025b-'));
  const path = join(dir, 'rec.webm');
  try {
    const writer = new RecordingFileWriter(path);
    await Promise.all([
      writer.append(Buffer.from('AAA')),
      writer.append(Buffer.from('BB')),
      writer.append(Buffer.from('C')),
    ]);
    const total = await writer.close();
    expect(total).toBe(6);
    expect(readFileSync(path).toString('utf8')).toBe('AAABBC');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a chunk after close is refused and the file keeps its content', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-025b-'));
  const path = join(dir, 'rec.webm');
  try {
    const writer = new RecordingFileWriter(path);
    await writer.append(Buffer.from('ok'));
    await writer.close();
    await expect(writer.append(Buffer.from('late'))).rejects.toThrow(/closed/);
    expect(readFileSync(path).toString('utf8')).toBe('ok');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
