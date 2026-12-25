import { it, expect, vi } from 'vitest';
import { RepositoryPoller } from '../server/repository-poller';

// Spec file 00 row 253 (AUD-00-253), slice G: the repository event producer. It polls the public events feed of each watched
// repository (owner/name, from the source hosting connector) through an injected fetch. The first poll of a repository only
// records what already exists; later polls dispatch each new branch push once. The token is optional and sent when present.
const pushEvent = (id: string, ref: string, head: string, repo = 'owner/app') => ({
  id,
  type: 'PushEvent',
  repo: { name: repo },
  payload: { ref, head },
});

function fakeFetch(pages: Array<unknown[] | number>) {
  const calls: Array<{ url: string; headers: Record<string, string> }> = [];
  const fetchFn = vi.fn(async (url: string, init?: { headers?: Record<string, string> }) => {
    calls.push({ url, headers: init?.headers ?? {} });
    const next = pages.shift();
    if (typeof next === 'number') return new Response('nope', { status: next });
    return new Response(JSON.stringify(next ?? []), { status: 200 });
  });
  return { fetchFn: fetchFn as unknown as typeof fetch, calls };
}

it('the first poll records existing events without dispatching them', async () => {
  const { fetchFn, calls } = fakeFetch([[pushEvent('1', 'refs/heads/main', 'aaa')]]);
  const dispatched: unknown[] = [];
  const poller = new RepositoryPoller({
    repositories: () => ['owner/app'],
    fetch: fetchFn,
    dispatch: async (p) => void dispatched.push(p),
  });
  expect(await poller.pollOnce()).toBe(0);
  expect(dispatched).toEqual([]);
  expect(calls[0].url).toBe('https://api.github.com/repos/owner/app/events');
});

it('a later poll dispatches each new branch push once, and skips other event types', async () => {
  const other = { id: '3', type: 'IssuesEvent', repo: { name: 'owner/app' }, payload: {} };
  const { fetchFn } = fakeFetch([
    [pushEvent('1', 'refs/heads/main', 'aaa')],
    [pushEvent('2', 'refs/heads/dev', 'bbb'), pushEvent('1', 'refs/heads/main', 'aaa'), other],
    [pushEvent('2', 'refs/heads/dev', 'bbb')],
  ]);
  const dispatched: unknown[] = [];
  const poller = new RepositoryPoller({ repositories: () => ['owner/app'], fetch: fetchFn, dispatch: async (p) => void dispatched.push(p) });
  await poller.pollOnce();
  expect(await poller.pollOnce()).toBe(1);
  expect(await poller.pollOnce()).toBe(0);
  expect(dispatched).toEqual([{ ref: 'refs/heads/dev', after: 'bbb', repository: { full_name: 'owner/app' } }]);
});

it('the token is sent as a bearer header when present and omitted when absent', async () => {
  const withToken = fakeFetch([[], []]);
  const p1 = new RepositoryPoller({ repositories: () => ['owner/app'], fetch: withToken.fetchFn, dispatch: async () => {}, token: () => 'tok-1' });
  await p1.pollOnce();
  expect(withToken.calls[0].headers.Authorization).toBe('Bearer tok-1');
  const without = fakeFetch([[]]);
  const p2 = new RepositoryPoller({ repositories: () => ['owner/app'], fetch: without.fetchFn, dispatch: async () => {} });
  await p2.pollOnce();
  expect(without.calls[0].headers.Authorization).toBeUndefined();
});

it('a repository name must be owner/name, and a failing feed throws without dispatching', async () => {
  const bad = new RepositoryPoller({ repositories: () => ['not a repo'], fetch: fakeFetch([]).fetchFn, dispatch: async () => {} });
  await expect(bad.pollOnce()).rejects.toThrow(/owner\/name/);
  const failing = new RepositoryPoller({ repositories: () => ['owner/app'], fetch: fakeFetch([503]).fetchFn, dispatch: async () => {} });
  await expect(failing.pollOnce()).rejects.toThrow(/503/);
});
