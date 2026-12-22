// Spec file 01 row 82 (AUD-01-082): retry loops for transient provider errors. The error classifiers are injected:
// the live provider error text that marks a busy session is not defined in the repo yet.
import { RESUME_RETRY_LIMIT, sessionBusyDelayMs } from './transient-recovery';

/** Retries an operation while its error is session-busy, waiting 15 s, 30 s, 60 s, then 120 s. */
export async function retrySessionBusy<T>(
  op: () => Promise<T>,
  isBusy: (error: unknown) => boolean,
  sleep: (ms: number) => Promise<void>,
  shouldContinue: () => boolean = () => true,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await op();
    } catch (error) {
      if (!isBusy(error) || !shouldContinue()) throw error;
      await sleep(sessionBusyDelayMs(attempt));
    }
  }
}

/** Retries a resume that timed out, up to RESUME_RETRY_LIMIT retries after the first attempt. */
export async function retryResumeTimeout<T>(
  op: () => Promise<T>,
  isResumeTimeout: (error: unknown) => boolean,
): Promise<T> {
  for (let retry = 0; ; retry++) {
    try {
      return await op();
    } catch (error) {
      if (!isResumeTimeout(error) || retry >= RESUME_RETRY_LIMIT) throw error;
    }
  }
}
