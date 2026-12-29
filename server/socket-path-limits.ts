// AUD-04-074-A: local domain socket path bounds and launch readiness. Pure.
export const SOCKET_PATH = {
  macosMax: 103,
  linuxMax: 107,
  readinessPollMs: 200,
  readinessTimeoutMs: 20_000,
  stopTimeoutMs: 2_000,
} as const;

export function socketPathFits(path: string, platform: string): boolean {
  const max = platform === 'darwin' ? SOCKET_PATH.macosMax : SOCKET_PATH.linuxMax;
  return path.length <= max;
}

/** While the launch is inside the 20 s window, keep checking readiness every 200 ms; after it, give up. */
export function launchReadiness(startedAt: number, now: number): { check: boolean; giveUp: boolean } {
  if (now - startedAt >= SOCKET_PATH.readinessTimeoutMs) return { check: false, giveUp: true };
  return { check: true, giveUp: false };
}
