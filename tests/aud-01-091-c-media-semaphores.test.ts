import { it, expect } from 'vitest';
import { MediaSemaphores, MEDIA_PERMITS } from '../server/media-semaphores';

// Spec file 01 row 207-area (AUD-01-091), slice C: two media semaphores, one for credit media tasks (4 permits) and one for
// subscription media tasks (2 permits). A task waits for a permit of its own pool; the pools do not share permits.
it('the permits match the spec: 4 credit, 2 subscription', () => {
  expect(MEDIA_PERMITS).toEqual({ credit: 4, subscription: 2 });
});

it('a fifth credit task waits until one of the four credit tasks releases', async () => {
  const sem = new MediaSemaphores();
  const releases = await Promise.all([1, 2, 3, 4].map(() => sem.acquire('credit')));
  let fifthGranted = false;
  const fifth = sem.acquire('credit').then((release) => {
    fifthGranted = true;
    return release;
  });
  await new Promise((r) => setImmediate(r));
  expect(fifthGranted).toBe(false);
  releases[0]();
  const release5 = await fifth;
  expect(fifthGranted).toBe(true);
  release5();
  releases.slice(1).forEach((r) => r());
});

it('subscription tasks have their own two permits and do not use the credit pool', async () => {
  const sem = new MediaSemaphores();
  const subs = await Promise.all([sem.acquire('subscription'), sem.acquire('subscription')]);
  const credit = await sem.acquire('credit');
  let thirdSubGranted = false;
  const thirdSub = sem.acquire('subscription').then((r) => {
    thirdSubGranted = true;
    return r;
  });
  await new Promise((r) => setImmediate(r));
  expect(thirdSubGranted).toBe(false);
  credit();
  subs[0]();
  (await thirdSub)();
  subs[1]();
});

it('waiting tasks are granted in arrival order', async () => {
  const sem = new MediaSemaphores();
  const held = await Promise.all([1, 2].map(() => sem.acquire('subscription')));
  const order: string[] = [];
  const a = sem.acquire('subscription').then((r) => (order.push('a'), r));
  const b = sem.acquire('subscription').then((r) => (order.push('b'), r));
  held[0]();
  (await a)();
  (await b)();
  held[1]();
  expect(order).toEqual(['a', 'b']);
});
