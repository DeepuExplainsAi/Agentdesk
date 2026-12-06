import { it, expect } from 'vitest';
import { awaitObservedRequests, observeSettledPage } from '../scripts/click-audit';
it('observes a slow profile-save response body before sampling persisted effects', async () => {
  let finish!: () => void;
  let sampled = false;
  const request = {
    response: async () => ({
      finished: () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    }),
  };
  const observation = awaitObservedRequests([request] as any, 1000).then(() => {
    sampled = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(sampled).toBe(false);
  finish();
  await observation;
  expect(sampled).toBe(true);
});
it('bounds unresolved requests and accepts intentionally aborted navigation requests', async () => {
  await expect(
    awaitObservedRequests([{ response: () => new Promise(() => {}) }] as any, 20),
  ).rejects.toThrow('did not settle');
  await expect(
    awaitObservedRequests([{ response: async () => null }] as any),
  ).resolves.toBeUndefined();
});

it('retries only a navigation-destroyed read and samples the new document and notices atomically', async () => {
  let reads = 0,
    loads = 0;
  const page = {
    waitForLoadState: async () => {
      loads++;
    },
    evaluate: async () => {
      if (++reads === 1)
        throw new Error(
          'page.evaluate: Execution context was destroyed, most likely because of a navigation',
        );
      return { fingerprint: 'signed-out-destination', effects: [] };
    },
  };
  await expect(observeSettledPage(page as any, 1000)).resolves.toEqual({
    fingerprint: 'signed-out-destination',
    effects: [],
  });
  expect(reads).toBe(2);
  expect(loads).toBe(2);
});
it('does not hide application evaluation failures or unbounded navigation', async () => {
  await expect(
    observeSettledPage({
      waitForLoadState: async () => {},
      evaluate: async () => {
        throw new Error('Unexpected DOM access failure');
      },
    } as any),
  ).rejects.toThrow('Unexpected DOM');
  await expect(
    observeSettledPage(
      {
        waitForLoadState: async () => new Promise((r) => setTimeout(r, 5)),
        evaluate: async () => {
          throw new Error('Execution context was destroyed');
        },
      } as any,
      1,
    ),
  ).rejects.toThrow('did not settle');
});
