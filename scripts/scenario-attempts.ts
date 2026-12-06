import { safeFailure } from './live-checks';
export type ScenarioAttempt = {
  attempt: number;
  status: 'PASS' | 'FAIL';
  step: string;
  modelDigest: string | null;
  modelDigests?: string[];
  turnAttemptCount?: number;
  elapsedMs: number;
  reason?: string;
  failure?: ReturnType<typeof safeFailure>;
  retryDelayMs?: number;
  retryBlockedReason?: string;
};
export function retryableTurnFailure(error: unknown) {
  return /HTTP (429|5\d\d)|Empty provider turn|No actual reply received|Provider reported an error|Provider could not be reached/.test(
    (error as Error)?.message || '',
  );
}
/** Only a qualifying error without output/tool side effects may replay a scenario. Assertions never get a free pass. */
export async function runScenarioAttempts<T>(options: {
  run: (context: { attempt: number; step: (name: string) => void }) => Promise<T>;
  modelDigest: () => string | null;
  sideEffectFree: () => boolean;
  beforeRetry?: () => Promise<void>;
  sleep?: (ms: number) => Promise<void>;
}) {
  const attempts: ScenarioAttempt[] = [];
  for (let attempt = 1; attempt <= 3; attempt++) {
    let step = 'setup';
    const at = Date.now();
    try {
      const value = await options.run({
        attempt,
        step: (name) => {
          step = name;
        },
      });
      attempts.push({
        attempt,
        step,
        status: 'PASS',
        modelDigest: options.modelDigest(),
        elapsedMs: Date.now() - at,
      });
      return { status: 'PASS' as const, value, attempts, attemptCount: attempts.length };
    } catch (error) {
      const retryable = retryableTurnFailure(error);
      const safe = options.sideEffectFree();
      const row: ScenarioAttempt = {
        attempt,
        step,
        status: 'FAIL',
        modelDigest: options.modelDigest(),
        elapsedMs: Date.now() - at,
        reason: (error as Error).message || 'Unknown verification failure',
        failure: safeFailure(error),
      };
      attempts.push(row);
      if (!retryable || !safe || attempt === 3) {
        row.retryBlockedReason = !retryable
          ? 'Assertion or nontransient error; not retried'
          : !safe
            ? 'Output or tool side effect already observed; replay refused'
            : 'Three attempts exhausted';
        return { status: 'FAIL' as const, attempts, attemptCount: attempts.length };
      }
      row.retryDelayMs = 15000 * 2 ** (attempt - 1);
      await (options.sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms))))(
        row.retryDelayMs,
      );
      try {
        await options.beforeRetry?.();
      } catch (setupError) {
        row.retryBlockedReason = 'Retry setup failed: ' + (setupError as Error).message;
        return { status: 'FAIL' as const, attempts, attemptCount: attempts.length };
      }
    }
  }
  throw new Error('Unreachable attempt state');
}
/** Called synchronously by the real delta observer, not a polling race against model speed. */
export function firstChunkStop(isRunning: () => boolean, stop: () => void) {
  const result = {
    streamObserved: false,
    stopRequested: false,
    reason: 'No chunk observed before completion; live stop check is best effort',
  };
  return {
    result,
    observe() {
      if (result.streamObserved) return;
      result.streamObserved = true;
      if (!isRunning()) {
        result.reason = 'Stream completed too quickly to request stop; no live stop claimed';
        return;
      }
      stop();
      result.stopRequested = true;
      result.reason = 'Stop requested synchronously after an observed chunk while running';
    },
  };
}
