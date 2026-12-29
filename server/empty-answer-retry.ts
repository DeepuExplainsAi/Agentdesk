// AUD-04-040-A: silent retry policy for an empty provider answer. Pure. The provider loop asks before it surfaces the failure.
export const EMPTY_ANSWER_SILENT_RETRIES = 1;

export function silentRetryAllowed(retriesSoFar: number): boolean {
  return retriesSoFar < EMPTY_ANSWER_SILENT_RETRIES;
}
