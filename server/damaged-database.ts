// Spec file 04 (AUD-04-026-B): a corrupt or I/O-failed database is marked damaged, and recovery flows refuse to
// overwrite user files while the mark stands. Verification reads error causes to depth 8.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PublicError } from './public-error';

export const CAUSE_DEPTH = 8;
const FLAG_FILE = 'damaged-database.json';

export function markDamaged(dataDir: string, reason: 'corrupt' | 'io'): void {
  writeFileSync(join(dataDir, FLAG_FILE), JSON.stringify({ reason, markedAt: new Date().toISOString() }), {
    mode: 0o600,
  });
}

export function isDamaged(dataDir: string): boolean {
  return existsSync(join(dataDir, FLAG_FILE)) && readFileSync(join(dataDir, FLAG_FILE), 'utf8').length > 0;
}

export function assertSafeToOverwrite(dataDir: string): void {
  if (isDamaged(dataDir)) {
    throw new PublicError('The database is damaged; recovery cannot overwrite it. Use the repair options.');
  }
}

/** The messages of an error and its causes, nearest first, read to CAUSE_DEPTH levels. */
export function causeChain(error: unknown): string[] {
  const messages: string[] = [];
  let current: unknown = error;
  while (current && messages.length < CAUSE_DEPTH) {
    messages.push(current instanceof Error ? current.message : String(current));
    current = current instanceof Error ? (current as Error & { cause?: unknown }).cause : undefined;
  }
  return messages;
}
