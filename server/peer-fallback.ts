// Spec file 04 row 061: HTTP fallback status, and the sleeping-host wait bounds. Pure: the caller supplies the clock.
export const HTTP_FALLBACK_TIMEOUT_MS = 15_000;
const HOST_WAIT_CAP_MS = 60_000;
const HOST_CHECK_MS = 30_000;
const ARRIVAL_TICKET_MARGIN_MS = 60_000;

/** A 304 without cached state is a protocol error; with cached state the cache is used. */
export function httpFallbackStatus(status: number, hasCachedState: boolean): 'ok' | 'use-cache' | 'protocol-error' {
  if (status === 304) return hasCachedState ? 'use-cache' : 'protocol-error';
  return 'ok';
}

/** Retry checks every 30 s; the last check lands exactly on the 60 s cap. */
export function arrivalCheckDelayMs(waitedMs: number): number {
  return Math.min(HOST_CHECK_MS, Math.max(0, HOST_WAIT_CAP_MS - waitedMs));
}

/** Keep waiting only inside the 60 s cap and while the arrival ticket keeps more than the 60 s margin. */
export function keepWaitingForHost(input: { waitedMs: number; ticketRemainingMs: number }): boolean {
  return input.waitedMs < HOST_WAIT_CAP_MS && input.ticketRemainingMs > ARRIVAL_TICKET_MARGIN_MS;
}
