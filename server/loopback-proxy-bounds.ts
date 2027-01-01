// AUD-04-084-A: loopback proxy header timeouts, initialize frame ceiling and port choice. Pure.
export const PROXY_BOUNDS = { postHeaderMs: 300_000, getDeleteHeaderMs: 30_000, initializeFrameBytes: 65_536 } as const;

export function proxyHeaderTimeoutMs(method: string): number {
  return method.toUpperCase() === 'POST' ? PROXY_BOUNDS.postHeaderMs : PROXY_BOUNDS.getDeleteHeaderMs;
}

export function initializeFrameOk(bytes: number): boolean {
  return bytes <= PROXY_BOUNDS.initializeFrameBytes;
}

/** The saved port when it is free; otherwise 0, which asks the OS for an ephemeral loopback port. */
export function choosePort(preferred: number | undefined, isFree: (port: number) => boolean): number {
  if (preferred !== undefined && isFree(preferred)) return preferred;
  return 0;
}
