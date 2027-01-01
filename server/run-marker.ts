// Spec file 03 row (AUD-03-071-A): the run marker. Schema version 1, atomic JSON.
// Heartbeat written at most every 60 s. Lifecycle Starting, Running, Quitting, Exited, moving forward only.
// Up to 10 crash records, each with up to 3 cause levels, newest kept.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

export const RUN_MARKER_HEARTBEAT_MS = 60_000;
export const RUN_MARKER_CRASH_LIMIT = 10;
export const RUN_MARKER_CAUSE_DEPTH = 3;

export type Lifecycle = 'starting' | 'running' | 'quitting' | 'exited';
export type CrashRecord = { at: number; message: string; causes: string[] };
export type RunMarker = {
  schemaVersion: 1;
  appVersion: string;
  processStartedAt: number;
  heartbeatAt: number;
  lifecycle: Lifecycle;
  cleanQuitReason: 'update' | 'session-end' | null;
  osSleeping: boolean;
  osSlept: boolean;
  osShutdown: boolean;
  crashRecords: CrashRecord[];
};

const NEXT: Record<Lifecycle, Lifecycle[]> = {
  starting: ['running', 'exited'],
  running: ['quitting', 'exited'],
  quitting: ['exited'],
  exited: [],
};

export function createRunMarker(appVersion: string, now: number): RunMarker {
  return {
    schemaVersion: 1,
    appVersion,
    processStartedAt: now,
    heartbeatAt: now,
    lifecycle: 'starting',
    cleanQuitReason: null,
    osSleeping: false,
    osSlept: false,
    osShutdown: false,
    crashRecords: [],
  };
}

export function heartbeat(m: RunMarker, now: number): RunMarker {
  return now - m.heartbeatAt >= RUN_MARKER_HEARTBEAT_MS ? { ...m, heartbeatAt: now } : m;
}

export function setLifecycle(m: RunMarker, next: Lifecycle): RunMarker {
  if (!NEXT[m.lifecycle].includes(next)) throw new Error(`Run marker cannot move from ${m.lifecycle} to ${next}`);
  return { ...m, lifecycle: next };
}

export function requestQuit(m: RunMarker, reason: 'update' | 'session-end'): RunMarker {
  return { ...setLifecycle(m, 'quitting'), cleanQuitReason: reason };
}

export function recordCrash(m: RunMarker, record: CrashRecord): RunMarker {
  const kept = [...m.crashRecords, { ...record, causes: record.causes.slice(0, RUN_MARKER_CAUSE_DEPTH) }];
  return { ...m, crashRecords: kept.slice(-RUN_MARKER_CRASH_LIMIT) };
}

export function markSleep(m: RunMarker): RunMarker {
  return { ...m, osSleeping: true, osSlept: true };
}

export function markWake(m: RunMarker): RunMarker {
  return { ...m, osSleeping: false };
}

export function markOsShutdown(m: RunMarker): RunMarker {
  return { ...m, osShutdown: true };
}

export function writeRunMarker(file: string, m: RunMarker): void {
  const tmp = file + '.tmp';
  writeFileSync(tmp, JSON.stringify(m, null, 2));
  renameSync(tmp, file);
}

export function readRunMarker(file: string): RunMarker | null {
  if (!existsSync(file)) return null;
  const v = JSON.parse(readFileSync(file, 'utf8')) as RunMarker;
  if (v.schemaVersion !== 1) throw new Error('Unknown run marker version');
  return v;
}
