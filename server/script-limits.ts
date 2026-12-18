// Spec file 04 (Script Evaluation and Sleep Bounds). Pure limits for injected browser scripts.
// No script runs here; the caps are enforced by whichever caller runs a script (not built yet).

export const SCRIPT_SLEEP_MAX_MS = 25000;

/** Sleep calls are clamped to the cap. A negative or non-finite value is refused. */
export function clampScriptSleep(ms: number): number {
  if (!Number.isFinite(ms) || ms < 0) throw new Error('Sleep must be a finite, non-negative number of milliseconds');
  return Math.min(ms, SCRIPT_SLEEP_MAX_MS);
}

export const SCRIPT_SOURCE_MAX_CHARS = 20000;

/** Script source is refused past 20000 characters (code points). It is never truncated. Returns the count. */
export function checkScriptSource(source: string): number {
  const count = [...source].length;
  if (count > SCRIPT_SOURCE_MAX_CHARS)
    throw new Error(`Script source is limited to ${SCRIPT_SOURCE_MAX_CHARS} characters`);
  return count;
}
