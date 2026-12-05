import { it, expect } from 'vitest';
import { awaitObservedRequests } from '../scripts/click-audit';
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
