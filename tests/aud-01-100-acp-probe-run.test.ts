import { it, expect, vi } from 'vitest';
import { acpProbeLock, runAcpProbe, ACP_PROBE } from '../server/acp-probe';

// Spec file 01 row 100 (AUD-01-100): ACP discovery queries share one probe lock, each attempt has a 5 s budget, and
// a failed attempt retries twice with a 250 ms pause.
it('every caller gets the same single-permit probe lock', () => {
  expect(acpProbeLock()).toBe(acpProbeLock());
  expect(ACP_PROBE.permits).toBe(1);
});

it('two concurrent probes run one after the other', async () => {
  const order: string[] = [];
  const slow = (name: string) =>
    runAcpProbe(async () => {
      order.push(`start:${name}`);
      await new Promise((r) => setTimeout(r, 20));
      order.push(`end:${name}`);
      return name;
    });
  await Promise.all([slow('a'), slow('b')]);
  expect(order).toEqual(['start:a', 'end:a', 'start:b', 'end:b']);
});

it('an attempt over the 5 s budget is aborted and retried twice, then the probe fails', async () => {
  vi.useFakeTimers();
  try {
    let attempts = 0;
    const settled = runAcpProbe(
      (signal) =>
        new Promise((_resolve, reject) => {
          attempts += 1;
          signal.addEventListener('abort', () => reject(new Error('probe budget exceeded')));
        }),
    ).then(
      () => 'ok',
      (e: Error) => e.message,
    );
    await vi.advanceTimersByTimeAsync(ACP_PROBE.budgetMs * 3 + ACP_PROBE.retryMs * 2 + 100);
    expect(await settled).toBe('probe budget exceeded');
    expect(attempts).toBe(1 + ACP_PROBE.retries);
  } finally {
    vi.useRealTimers();
  }
});
