import { it, expect, vi, beforeEach, afterEach } from 'vitest';

// Batch 25 K3: the request log keeps one minute of requests the app sends. The polling switch decides
// whether timed requests are sent at all: off means the timed path sends nothing.
function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
  };
}
beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('localStorage', memoryStorage());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it('the polling switch is on by default, persists off, and reads back', async () => {
  const net = await import('../src/net-log');
  expect(net.pollingEnabled()).toBe(true);
  net.setPolling(false);
  expect(localStorage.getItem('agentdesk:polling')).toBe('off');
  expect(net.pollingEnabled()).toBe(false);
  net.setPolling(true);
  expect(localStorage.getItem('agentdesk:polling')).toBe('on');
});

it('the request log keeps requests for one minute, then drops them', async () => {
  const net = await import('../src/net-log');
  const t0 = 1_000_000;
  net.logRequest('command', 'team.heartbeat', '200', t0);
  expect(net.recentRequests(t0 + 59_999)).toHaveLength(1);
  expect(net.recentRequests(t0 + 60_000)).toHaveLength(0);
});

it('a timed command sends nothing while polling is off, and sends once while it is on', async () => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ result: {} }), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  const net = await import('../src/net-log');
  const api = await import('../src/api');
  net.setPolling(false);
  await api.pollCommand('team.heartbeat', { status: 'online' });
  expect(fetchMock).not.toHaveBeenCalled();
  net.setPolling(true);
  await api.pollCommand('team.heartbeat', { status: 'online' });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
