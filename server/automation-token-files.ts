// Spec file 01, section 6.1 row 6: automation token and header hint files. Written atomically (temp file then rename).
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function atomicWrite(path: string, text: string) {
  const tmp = path + '.tmp';
  writeFileSync(tmp, text, { mode: 0o600 });
  chmodSync(tmp, 0o600);
  renameSync(tmp, path);
}

export function writeAutomationTokenFiles(dir: string): string {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const token = randomBytes(32).toString('base64url');
  atomicWrite(join(dir, 'automation.token'), token);
  atomicWrite(join(dir, 'automation.header'), `Authorization: Bearer ${token}\n`);
  return token;
}

export function readAutomationToken(dir: string): string | null {
  const path = join(dir, 'automation.token');
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

export function tokenMatches(expected: string, given: string | undefined): boolean {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
