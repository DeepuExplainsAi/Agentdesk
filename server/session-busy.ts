// Spec file 01 row 82 (AUD-01-082): the live producer of a session-busy error and the retry around a provider turn.
// A provider adapter raises SessionBusyError when its CLI or endpoint reports that the session is in use.
// The retry runs only before output has streamed (a retry must not repeat text) and stops once the turn is aborted.
import { PublicError } from './public-error';
import { retrySessionBusy } from './transient-retry';

export class SessionBusyError extends PublicError {
  readonly sessionBusy = true;
}

export function isSessionBusyError(error: unknown): boolean {
  return error instanceof SessionBusyError;
}

export function runProviderWithBusyRetry<T>(
  op: () => Promise<T>,
  options: { sleep: (ms: number) => Promise<void>; streamed: () => boolean; aborted: () => boolean },
): Promise<T> {
  return retrySessionBusy(op, isSessionBusyError, options.sleep, () => !options.streamed() && !options.aborted());
}
