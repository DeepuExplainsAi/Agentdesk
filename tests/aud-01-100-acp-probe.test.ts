import { it, expect } from 'vitest';
import { ACP_PROBE, acpProbeLock } from '../server/acp-probe';

// Spec file 01 row 100 (AUD-01-100): ACP model discovery is serialized under a 1-permit lock, with a 5,000 ms probe
// budget, 1,000 ms close cleanup and two retries 250 ms apart.
it('the probe limits match the spec', () => {
  expect(ACP_PROBE).toEqual({ permits: 1, budgetMs: 5000, closeCleanupMs: 1000, retryMs: 250, retries: 2 });
});

it('two ACP probes never run at the same time', async () => {
  const order: string[] = [];
  const lock = acpProbeLock();
  const run = async (name: string) => {
    const release = await lock.acquire();
    order.push(name + ':start');
    await new Promise((r) => setTimeout(r, 5));
    order.push(name + ':end');
    release();
  };
  await Promise.all([run('a'), run('b')]);
  expect(order).toEqual(['a:start', 'a:end', 'b:start', 'b:end']);
});
