import { it, expect } from 'vitest';
import { EXTENSION_PROBE, probeTimeoutMs, schemaDepthAllowed, staleRevision } from '../server/extension-probes';

// AUD-04-085-A: extension availability. A binary path check probes for 2000 ms. STDIO probes wait 60000 ms (plus a
// 60000 ms managed runtime install wait); HTTP probes wait 30000 ms; a tool invocation may run up to 300000 ms. Schema
// traversal halts at depth 256. An optimistic-concurrency HTTP 409 is a stale access revision.
it('names the extension probe limits', () => {
  expect(EXTENSION_PROBE).toEqual({
    binaryCheckMs: 2_000,
    stdioProbeMs: 60_000,
    managedInstallWaitMs: 60_000,
    httpProbeMs: 30_000,
    toolInvocationMaxMs: 300_000,
    schemaDepthCap: 256,
  });
});

it('gives each probe kind its spec timeout, with the managed install wait added for STDIO', () => {
  expect(probeTimeoutMs('binary')).toBe(2_000);
  expect(probeTimeoutMs('stdio')).toBe(60_000);
  expect(probeTimeoutMs('stdio', { managedInstall: true })).toBe(120_000);
  expect(probeTimeoutMs('http')).toBe(30_000);
});

it('halts schema traversal at depth 256', () => {
  expect(schemaDepthAllowed(255)).toBe(true);
  expect(schemaDepthAllowed(256)).toBe(false);
});

it('treats HTTP 409 as a stale access revision', () => {
  expect(staleRevision(409)).toBe(true);
  expect(staleRevision(200)).toBe(false);
});
