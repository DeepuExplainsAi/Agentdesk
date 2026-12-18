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

export const SCRIPT_RESULT_MAX_BYTES = 1048576;

/** An evaluated result is refused past 1,048,576 UTF-8 bytes. It is never truncated. Returns the byte count. */
export function checkScriptResult(result: string): number {
  const bytes = Buffer.byteLength(result, 'utf8');
  if (bytes > SCRIPT_RESULT_MAX_BYTES)
    throw new Error(`Script result is limited to ${SCRIPT_RESULT_MAX_BYTES} bytes`);
  return bytes;
}

export const SCRIPT_TIMEOUT_MAX_MS = 120000;

/** A requested execution timeout is clamped to 120000 ms. A zero, negative or non-finite one is refused. */
export function clampScriptTimeout(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) throw new Error('Timeout must be a finite, positive number of milliseconds');
  return Math.min(ms, SCRIPT_TIMEOUT_MAX_MS);
}
