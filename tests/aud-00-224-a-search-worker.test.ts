import { it, expect, afterEach } from 'vitest';
import { SearchExecutor } from '../server/search-executor';

// Spec file 00 row 224 (AUD-00-224): the full-text search index runs off the main thread and serves Global Search.
// A query matches every term as a prefix of some indexed word (AND). Results are capped by the limit.
let executor: SearchExecutor | undefined;
afterEach(async () => {
  await executor?.close();
  executor = undefined;
});

it('indexes documents and returns the ids that match every query term as a prefix', async () => {
  executor = new SearchExecutor();
  await executor.index('m1', 'Hello world from the agent');
  await executor.index('m2', 'Worldwide shipping notes');
  await executor.index('m3', 'Hello there');
  expect(await executor.query('hello wor')).toEqual(['m1']);
  expect(await executor.query('hello')).toEqual(['m1', 'm3']);
  expect(await executor.query('zzz')).toEqual([]);
});

it('removes a document from the index', async () => {
  executor = new SearchExecutor();
  await executor.index('m1', 'alpha beta');
  await executor.remove('m1');
  expect(await executor.query('alpha')).toEqual([]);
});

it('caps the number of results', async () => {
  executor = new SearchExecutor();
  for (let i = 0; i < 5; i++) await executor.index(`d${i}`, 'shared term');
  expect(await executor.query('shared', 2)).toHaveLength(2);
});

it('runs its work on a worker thread, not the main thread', async () => {
  executor = new SearchExecutor();
  const info = await executor.info();
  expect(info.isMainThread).toBe(false);
});
