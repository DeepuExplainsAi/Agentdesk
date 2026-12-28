import { it, expect } from 'vitest';
import { scriptEvalPlan } from '../server/cache-taint';

// AUD-01-023-A: before arbitrary script runs on a tab, other tabs are checked. When another agent's tab shares the
// origin and that origin holds Cache Storage or Service Workers, the origin's caches and workers are purged before
// the script runs. Tabs of the same agent, other origins, and origins without caches do not count.
it('purges the shared origin when another agent holds caches or workers there', () => {
  const plan = scriptEvalPlan({
    agentId: 'a1',
    origin: 'https://shop.example',
    others: [{ agentId: 'a2', origin: 'https://shop.example', hasCacheOrWorker: true }],
  });
  expect(plan).toEqual({ action: 'purge', origin: 'https://shop.example' });
});

it('allows the script when there is no conflicting tab', () => {
  expect(
    scriptEvalPlan({
      agentId: 'a1',
      origin: 'https://shop.example',
      others: [
        { agentId: 'a1', origin: 'https://shop.example', hasCacheOrWorker: true },
        { agentId: 'a2', origin: 'https://other.example', hasCacheOrWorker: true },
        { agentId: 'a2', origin: 'https://shop.example', hasCacheOrWorker: false },
      ],
    }),
  ).toEqual({ action: 'allow' });
});
