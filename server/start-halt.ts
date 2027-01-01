// Spec file 03 row (AUD-03-073-A): the startup halt marker. Schema version 1, atomic JSON.
// Reason is newer-database or startup-failed. The error cause chain is kept to depth 8.
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';

export const START_HALT_CAUSE_DEPTH = 8;
const REASONS = ['newer-database', 'startup-failed'] as const;
export type HaltReason = (typeof REASONS)[number];

export type HaltMarker = {
  schemaVersion: 1;
  reason: HaltReason;
  appVersion: string;
  haltedAt: number;
  causes: string[];
};

export function causeChain(error: unknown): string[] {
  const out: string[] = [];
  let e: unknown = error;
  while (e !== undefined && e !== null && out.length < START_HALT_CAUSE_DEPTH) {
    out.push(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
    e = e instanceof Error ? (e as Error & { cause?: unknown }).cause : undefined;
  }
  return out;
}

export function createHaltMarker(input: { reason: HaltReason; appVersion: string; now: number; error?: unknown }): HaltMarker {
  if (!(REASONS as readonly string[]).includes(input.reason)) throw new Error('Unknown halt reason');
  return {
    schemaVersion: 1,
    reason: input.reason,
    appVersion: input.appVersion,
    haltedAt: input.now,
    causes: input.error === undefined ? [] : causeChain(input.error),
  };
}

export function writeHaltMarker(file: string, m: HaltMarker): void {
  const tmp = file + '.tmp';
  writeFileSync(tmp, JSON.stringify(m, null, 2));
  renameSync(tmp, file);
}

export function readHaltMarker(file: string): HaltMarker | null {
  if (!existsSync(file)) return null;
  const v = JSON.parse(readFileSync(file, 'utf8')) as HaltMarker;
  if (v.schemaVersion !== 1) throw new Error('Unknown halt marker version');
  return v;
}

export function clearHaltMarker(file: string): void {
  rmSync(file, { force: true });
}
