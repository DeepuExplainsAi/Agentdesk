import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RotatingSampleLog, SAMPLE_LOG_BYTES } from '../server/rotating-sample-log';

// Spec file 01, section 8.9: the resource watchdog keeps a 1 MiB rotating sample log. When a line would take the
// current file past the limit, the file moves to a .1 backup and a new file starts.
it('uses a 1 MiB limit', () => {
  expect(SAMPLE_LOG_BYTES).toBe(1024 * 1024);
});

it('appends lines to one file while under the limit', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-samples-'));
  try {
    const log = new RotatingSampleLog(join(dir, 'samples.log'), 100);
    log.append('one');
    log.append('two');
    expect(readFileSync(join(dir, 'samples.log'), 'utf8')).toBe('one\ntwo\n');
    expect(existsSync(join(dir, 'samples.log.1'))).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('rotates to a .1 backup when the next line would pass the limit', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-samples-rot-'));
  try {
    const log = new RotatingSampleLog(join(dir, 'samples.log'), 10);
    log.append('aaaa');
    log.append('bbbb');
    log.append('cccc');
    expect(readFileSync(join(dir, 'samples.log.1'), 'utf8')).toBe('aaaa\nbbbb\n');
    expect(readFileSync(join(dir, 'samples.log'), 'utf8')).toBe('cccc\n');
    expect(statSync(join(dir, 'samples.log')).size).toBeLessThanOrEqual(10);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
