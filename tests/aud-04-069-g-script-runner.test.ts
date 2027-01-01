import { it, expect } from 'vitest';
import { runInjectedScript } from '../server/script-runner';

// Spec file 04 (AUD-04-069): injected browser scripts run with the sleep, source, result and timeout caps.
// The page is a fake here (no Chromium in this sandbox): the runner must pass capped values and refuse oversize work.
type Call = { source: string; sleepCapMs: number; timeoutMs: number };
function fakePage(result: unknown) {
  const calls: Call[] = [];
  return {
    calls,
    page: {
      evaluate: async (args: Call) => {
        calls.push(args);
        return result;
      },
    },
  };
}

it('runs the source with the sleep cap and the clamped timeout', async () => {
  const { page, calls } = fakePage('done');
  const out = await runInjectedScript(page, 'return 1', { timeoutMs: 999999 });
  expect(out).toEqual({ value: 'done', bytes: 4 });
  expect(calls[0]).toEqual({ source: 'return 1', sleepCapMs: 25000, timeoutMs: 120000 });
});

it('refuses source past 20,000 characters before the page is touched', async () => {
  const { page, calls } = fakePage('x');
  await expect(runInjectedScript(page, 'a'.repeat(20001), { timeoutMs: 1000 })).rejects.toThrow(/20000/);
  expect(calls).toHaveLength(0);
});

it('refuses a result past 1,048,576 bytes and never truncates it', async () => {
  const { page } = fakePage('z'.repeat(1048577));
  await expect(runInjectedScript(page, 'return 1', { timeoutMs: 1000 })).rejects.toThrow(/1048576 bytes/);
});

it('refuses a zero timeout', async () => {
  const { page } = fakePage('x');
  await expect(runInjectedScript(page, 'return 1', { timeoutMs: 0 })).rejects.toThrow(/Timeout/);
});
