import { it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { promisify } from 'node:util';
import {
  mkdtempSync,
  writeFileSync,
  mkdirSync,
  readFileSync,
  existsSync,
  symlinkSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
const require = createRequire(import.meta.url);
it('uses patched archiving and the original callback temporary-directory boundary without wildcard deletion', async () => {
  const temp = require('temp');
  const outside = mkdtempSync(join(tmpdir(), 'ad-packaging-outside-'));
  const directory = await promisify(temp.mkdir)({ prefix: '../../unsafe-prefix' });
  try {
    expect(dirname(directory)).toBe(tmpdir());
    expect(basename(directory)).toMatch(/^ad-packaging-/);
    const content = join(directory, 'app');
    mkdirSync(content);
    writeFileSync(join(content, 'original.txt'), 'Original packaging fixture');
    const asar = await import('@electron/asar');
    const archive = join(directory, 'app.asar');
    await asar.createPackage(content, archive);
    expect(asar.extractFile(archive, 'original.txt').toString()).toBe('Original packaging fixture');
    writeFileSync(join(outside, 'preserved.txt'), 'Do not delete outside allocated directories');
    symlinkSync(
      outside,
      join(directory, 'outside-link'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );
    expect(temp.cleanupSync().dirs).toBeGreaterThanOrEqual(1);
    expect(existsSync(directory)).toBe(false);
    expect(readFileSync(join(outside, 'preserved.txt'), 'utf8')).toContain('Do not delete');
  } finally {
    temp.cleanupSync();
    rmSync(outside, { recursive: true, force: true });
  }
});
