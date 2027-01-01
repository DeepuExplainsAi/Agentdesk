import { it, expect } from 'vitest';
import { ProviderQueue } from '../server/provider-queue';
it('serializes concurrent triggers per provider, permits independent providers and removes cancelled waiters', async () => {
  const queue = new ProviderQueue();
  const first = await queue.acquire('one', new AbortController().signal);
  let acquired = false;
  const cancelled = new AbortController();
  const rejected = queue.acquire('one', cancelled.signal);
  const rejection = expect(rejected).rejects.toThrow('queued');
  const next = queue.acquire('one', new AbortController().signal).then((release) => {
    acquired = true;
    return release;
  });
  const other = await queue.acquire('two', new AbortController().signal);
  await Promise.resolve();
  expect(acquired).toBe(false);
  cancelled.abort();
  await rejection;
  first();
  first();
  const release = await next;
  expect(acquired).toBe(true);
  release();
  other();
  const final = await queue.acquire('one', new AbortController().signal);
  final();
});
