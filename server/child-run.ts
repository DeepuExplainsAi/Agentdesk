// Spec file 00 row 151 (AUD-01-049): runs one command through a started utility child and collects its output.
import { PublicError } from './public-error';
import type { UtilityChild } from './utility-launcher';

export type ChildRunResult = { code: number | null; stdout: string };
export type ChildRunLimits = { cwd?: string; timeoutMs: number; maxBytes: number };

/**
 * Spawns the command in the utility child with the given environment and working directory, and resolves with its
 * stdout and exit code once the process has exited. A spawn failure rejects with "Command not installed"; a run past
 * the timeout or the output cap is stopped (kill) and rejects with the matching message.
 */
export function runInChild(
  child: UtilityChild,
  command: string,
  args: string[],
  env: Record<string, string>,
  limits: ChildRunLimits,
): Promise<ChildRunResult> {
  return new Promise<ChildRunResult>((resolve, reject) => {
    let stdout = '',
      bytes = 0,
      settled = false;
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };
    const stop = (error: PublicError) =>
      settle(() => {
        child.request('kill', {}).catch(() => undefined);
        reject(error);
      });
    const timer = setTimeout(() => stop(new PublicError('Command inspection timed out')), limits.timeoutMs);
    child.onChunk((stream, data) => {
      bytes += Buffer.byteLength(data);
      if (bytes > limits.maxBytes) return stop(new PublicError('Inspection output limit'));
      if (stream === 'stdout') stdout += data;
    });
    child.onExit((code) => settle(() => resolve({ code, stdout })));
    child.request('spawn', { command, args, env, cwd: limits.cwd }).catch(() =>
      settle(() => reject(new PublicError('Command not installed'))),
    );
  });
}
