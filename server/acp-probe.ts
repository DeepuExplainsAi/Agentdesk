// Spec file 01 row 100 (AUD-01-100): ACP model discovery limits and its single-permit probe lock.
import { LaunchGate } from './launch-gate';

export const ACP_PROBE = {
  permits: 1,
  budgetMs: 5000,
  closeCleanupMs: 1000,
  retryMs: 250,
  retries: 2,
} as const;

// One lock for the whole process, so discovery queries never overlap.
const probeLock = new LaunchGate(ACP_PROBE.permits);

/** Each ACP discovery query holds this lock, so queries run one at a time. */
export function acpProbeLock(): LaunchGate {
  return probeLock;
}

/**
 * Runs one ACP discovery query under the probe lock. Each attempt gets the budget; the attempt's signal aborts when
 * the budget ends. A failed or over-budget attempt is retried after the retry pause, up to `retries` times.
 */
export async function runAcpProbe<T>(attempt: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const release = await probeLock.acquire();
  try {
    let lastError: unknown;
    for (let tries = 0; tries <= ACP_PROBE.retries; tries++) {
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const budget = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('ACP probe budget exceeded'));
        }, ACP_PROBE.budgetMs);
      });
      try {
        return await Promise.race([attempt(controller.signal), budget]);
      } catch (error) {
        lastError = error;
      } finally {
        clearTimeout(timer);
      }
      if (tries < ACP_PROBE.retries)
        await new Promise((resolve) => setTimeout(resolve, ACP_PROBE.retryMs));
    }
    throw lastError;
  } finally {
    release();
  }
}
