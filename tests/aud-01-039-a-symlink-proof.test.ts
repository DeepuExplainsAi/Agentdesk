import { it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { safePath } from '../server/safe-path';

// Spec file 01 row 39 (AUD-01-039): link chains that circle or escape a writable root are refused.
// safePath refuses every symbolic link component, which is stricter than a 40-hop resolver: a chain of any length,
// circular or long, never resolves to a write target.
const posix = process.platform !== 'win32';

it.runIf(posix)('refuses a circular symlink pair inside the root', () => {
  const root = mkdtempSync(join(tmpdir(), 'ad-hops-'));
  try {
    symlinkSync(join(root, 'b'), join(root, 'a'));
    symlinkSync(join(root, 'a'), join(root, 'b'));
    expect(() => safePath(root, 'a', 'file.txt')).toThrow(/Symbolic links/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it.runIf(posix)('refuses a 41-link chain that ends at a real file', () => {
  const root = mkdtempSync(join(tmpdir(), 'ad-hops-'));
  try {
    const target = join(root, 'real');
    mkdirSync(target);
    writeFileSync(join(target, 'x.txt'), 'x');
    let previous = target;
    for (let i = 0; i < 41; i++) {
      const link = join(root, `l${i}`);
      symlinkSync(previous, link);
      previous = link;
    }
    expect(() => safePath(root, 'l40', 'x.txt')).toThrow(/Symbolic links/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it('a plain path under the root resolves', () => {
  const root = mkdtempSync(join(tmpdir(), 'ad-hops-'));
  try {
    expect(safePath(root, 'a', 'b.txt')).toBe(join(root, 'a', 'b.txt'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
