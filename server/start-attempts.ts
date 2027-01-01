// Spec file 03 row (AUD-03-072-A): the start attempts counter. Schema version 1, atomic JSON.
// A boot still "starting" when the next one begins (and not ended by an OS shutdown) counts as a failure.
// A boot that reaches running resets the count and records the last known good version. A corrupt or unknown-version
// file reads as the default state (this build's choice).
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

export const START_ATTEMPTS_THRESHOLD = 3;

export type CurrentBoot = {
  appVersion: string;
  startedAt: number;
  state: 'starting' | 'running' | 'failed';
  failureCategory: string | null;
  osShutdown: boolean;
};

export type StartAttempts = {
  schemaVersion: 1;
  appVersion: string;
  consecutiveBootFailures: number;
  lastFailureReason: string | null;
  lastKnownGoodAppVersion: string | null;
  lastGoodDbSchemaVersion: number | null;
  suspectedLoopVersion: string | null;
  damagedDatabase: boolean;
  currentBoot: CurrentBoot | null;
};

export function defaultStartAttempts(appVersion: string): StartAttempts {
  return {
    schemaVersion: 1,
    appVersion,
    consecutiveBootFailures: 0,
    lastFailureReason: null,
    lastKnownGoodAppVersion: null,
    lastGoodDbSchemaVersion: null,
    suspectedLoopVersion: null,
    damagedDatabase: false,
    currentBoot: null,
  };
}

export function beginBoot(s: StartAttempts, appVersion: string, now: number): StartAttempts {
  let next = s;
  const prev = s.currentBoot;
  if (prev && prev.state === 'starting' && !prev.osShutdown) {
    next = recordFailure({ ...s, currentBoot: prev }, 'unclean-start');
  }
  return {
    ...next,
    appVersion,
    currentBoot: { appVersion, startedAt: now, state: 'starting', failureCategory: null, osShutdown: false },
  };
}

export function markRunning(s: StartAttempts, appVersion: string): StartAttempts {
  if (!s.currentBoot) throw new Error('No boot in progress');
  return {
    ...s,
    consecutiveBootFailures: 0,
    lastFailureReason: s.lastFailureReason,
    lastKnownGoodAppVersion: appVersion,
    currentBoot: { ...s.currentBoot, state: 'running' },
  };
}

export function recordFailure(s: StartAttempts, category: string): StartAttempts {
  if (!s.currentBoot) throw new Error('No boot in progress');
  const consecutive = s.consecutiveBootFailures + 1;
  return {
    ...s,
    consecutiveBootFailures: consecutive,
    lastFailureReason: category,
    suspectedLoopVersion: consecutive >= START_ATTEMPTS_THRESHOLD ? s.currentBoot.appVersion : s.suspectedLoopVersion,
    currentBoot: { ...s.currentBoot, state: 'failed', failureCategory: category },
  };
}

export function markOsShutdown(s: StartAttempts): StartAttempts {
  if (!s.currentBoot) throw new Error('No boot in progress');
  return { ...s, currentBoot: { ...s.currentBoot, osShutdown: true } };
}

export function needsRecovery(s: StartAttempts): boolean {
  return s.consecutiveBootFailures >= START_ATTEMPTS_THRESHOLD;
}

export function parseStartAttempts(raw: unknown, appVersion: string): StartAttempts {
  let value = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return defaultStartAttempts(appVersion);
    }
  }
  if (!value || typeof value !== 'object' || (value as { schemaVersion?: unknown }).schemaVersion !== 1)
    return defaultStartAttempts(appVersion);
  const v = value as StartAttempts;
  if (!Number.isInteger(v.consecutiveBootFailures) || v.consecutiveBootFailures < 0) return defaultStartAttempts(appVersion);
  return { ...defaultStartAttempts(appVersion), ...v, schemaVersion: 1 };
}

export function writeStartAttempts(file: string, s: StartAttempts): void {
  const tmp = file + '.tmp';
  writeFileSync(tmp, JSON.stringify(s, null, 2));
  renameSync(tmp, file);
}

export function readStartAttempts(file: string, appVersion: string): StartAttempts {
  if (!existsSync(file)) return defaultStartAttempts(appVersion);
  return parseStartAttempts(readFileSync(file, 'utf8'), appVersion);
}

/** Counts one process start on disk. Returns whether the boot counter now needs recovery. */
export function bootAttempt(file: string, appVersion: string, now: number): { recoveryNeeded: boolean; state: StartAttempts } {
  const state = beginBoot(readStartAttempts(file, appVersion), appVersion, now);
  writeStartAttempts(file, state);
  return { recoveryNeeded: needsRecovery(state), state };
}

/** Called once the app is ready: the current boot reached running, so the count resets on disk. */
export function bootReachedRunning(file: string, appVersion: string): void {
  const current = readStartAttempts(file, appVersion);
  if (!current.currentBoot) return;
  writeStartAttempts(file, markRunning(current, appVersion));
}
