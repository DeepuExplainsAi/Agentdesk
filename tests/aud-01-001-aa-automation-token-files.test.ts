import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, statSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeAutomationTokenFiles, readAutomationToken, tokenMatches } from '../server/automation-token-files';

// Spec file 01, section 6.1 row 6: the local automation server's 32-byte URL-safe bearer token is written atomically
// to a token file and a header hint file, and compared in constant time.
it('writes a 43-character token and a hint file, atomically, with owner-only mode', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-auto-token-'));
  try {
    const token = writeAutomationTokenFiles(dir);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(readFileSync(join(dir, 'automation.token'), 'utf8')).toBe(token);
    expect(readFileSync(join(dir, 'automation.header'), 'utf8')).toContain(`Authorization: Bearer ${token}`);
    expect(statSync(join(dir, 'automation.token')).mode & 0o777).toBe(0o600);
    expect(readdirSync(dir).some((f) => f.endsWith('.tmp'))).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('reads back the token and matches it exactly', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-auto-token-read-'));
  try {
    const token = writeAutomationTokenFiles(dir);
    expect(readAutomationToken(dir)).toBe(token);
    expect(tokenMatches(token, token)).toBe(true);
    expect(tokenMatches(token, 'x'.repeat(43))).toBe(false);
    expect(tokenMatches(token, undefined)).toBe(false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a second write replaces the token', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-auto-token-second-'));
  try {
    const a = writeAutomationTokenFiles(dir);
    const b = writeAutomationTokenFiles(dir);
    expect(a).not.toBe(b);
    expect(readAutomationToken(dir)).toBe(b);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
