// AUD-01-109-A: scripted refresher limits. Pure: the caller supplies time and the running count.
export const SCRIPTED_REFRESHER = {
  maxConcurrent: 2,
  launchStaggerMs: 500,
  executionCapMs: 20_000,
  stdoutCapBytes: 65_536,
  failureBackoffCeilingMs: 3_600_000,
} as const;

/** Earliest launch time for the next script, or null while two scripts are already running. */
export function nextLaunchAt(now: number, lastLaunchAt: number | undefined, running: number): number | null {
  if (running >= SCRIPTED_REFRESHER.maxConcurrent) return null;
  if (lastLaunchAt === undefined) return now;
  return Math.max(now, lastLaunchAt + SCRIPTED_REFRESHER.launchStaggerMs);
}

/** Keeps the output within 64 KiB, cutting at a whole character. */
export function capStdout(text: string): string {
  const cap = SCRIPTED_REFRESHER.stdoutCapBytes;
  if (Buffer.byteLength(text, 'utf8') <= cap) return text;
  let out = '';
  let bytes = 0;
  for (const ch of text) {
    const n = Buffer.byteLength(ch, 'utf8');
    if (bytes + n > cap) break;
    out += ch;
    bytes += n;
  }
  return out;
}

export function executionExpired(startedAt: number, now: number): boolean {
  return now - startedAt >= SCRIPTED_REFRESHER.executionCapMs;
}

export function capFailureBackoff(backoffMs: number): number {
  return Math.min(backoffMs, SCRIPTED_REFRESHER.failureBackoffCeilingMs);
}
