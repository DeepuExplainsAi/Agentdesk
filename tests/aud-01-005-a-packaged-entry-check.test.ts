import { it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkPackagedEntry } from '../desktop/packaged-entry-check';

// AUD-01-005-A: before the main runtime is imported, the packaged entry checks its package metadata and its entry
// module. A corrupt or missing metadata file, or a missing entry module, is reported with a reason.
function root(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'ad-entry-check-'));
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), body);
  }
  return dir;
}

it('a complete package passes', () => {
  const dir = root({ 'package.json': JSON.stringify({ name: 'app', main: 'dist/main.js' }), 'dist/main.js': '' });
  try {
    expect(checkPackagedEntry(dir)).toEqual({ ok: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('missing package metadata is reported', () => {
  const dir = root({ 'dist/main.js': '' });
  try {
    expect(checkPackagedEntry(dir)).toEqual({ ok: false, reason: 'missing-package-metadata' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('corrupt package metadata is reported', () => {
  const dir = root({ 'package.json': '{ broken', 'dist/main.js': '' });
  try {
    expect(checkPackagedEntry(dir)).toEqual({ ok: false, reason: 'corrupt-package-metadata' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a missing entry module is reported', () => {
  const dir = root({ 'package.json': JSON.stringify({ name: 'app', main: 'dist/main.js' }) });
  try {
    expect(checkPackagedEntry(dir)).toEqual({ ok: false, reason: 'missing-entry-module' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
