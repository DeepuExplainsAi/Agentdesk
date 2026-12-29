// AUD-04-085-A: extension availability probes and access revision errors. Pure.
export const EXTENSION_PROBE = {
  binaryCheckMs: 2_000,
  stdioProbeMs: 60_000,
  managedInstallWaitMs: 60_000,
  httpProbeMs: 30_000,
  toolInvocationMaxMs: 300_000,
  schemaDepthCap: 256,
} as const;

export function probeTimeoutMs(kind: 'binary' | 'stdio' | 'http', options: { managedInstall?: boolean } = {}): number {
  if (kind === 'binary') return EXTENSION_PROBE.binaryCheckMs;
  if (kind === 'http') return EXTENSION_PROBE.httpProbeMs;
  return EXTENSION_PROBE.stdioProbeMs + (options.managedInstall ? EXTENSION_PROBE.managedInstallWaitMs : 0);
}

export function schemaDepthAllowed(depth: number): boolean {
  return depth < EXTENSION_PROBE.schemaDepthCap;
}

export function staleRevision(status: number): boolean {
  return status === 409;
}
