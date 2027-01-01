import { it, expect } from 'vitest';
import { createServer } from 'node:http';
import { startSafeModeServer } from '../server/safe-mode-server';

// AUD-01-069-A: the safe-mode recovery server. A read-only diagnostics surface: GET returns the diagnostics, every
// other method is refused with 405 and does not run anything. When the configured port is busy, it falls back to an
// ephemeral port (this build's choice).
it('GET returns the diagnostics as JSON; POST is refused and changes nothing', async () => {
  let calls = 0;
  const srv = await startSafeModeServer({ host: '127.0.0.1', port: 0, diagnostics: () => ({ reason: 'crash-loop', calls }) });
  try {
    const get = await fetch(`http://127.0.0.1:${srv.port}/`);
    expect(get.status).toBe(200);
    expect(await get.json()).toEqual({ reason: 'crash-loop', calls: 0 });
    const post = await fetch(`http://127.0.0.1:${srv.port}/`, { method: 'POST' });
    expect(post.status).toBe(405);
    expect(calls).toBe(0);
  } finally {
    await srv.close();
  }
});

it('a busy configured port falls back to another port that still serves', async () => {
  const busy = createServer();
  await new Promise<void>((r) => busy.listen(0, '127.0.0.1', () => r()));
  const busyPort = (busy.address() as { port: number }).port;
  const srv = await startSafeModeServer({ host: '127.0.0.1', port: busyPort, diagnostics: () => ({ ok: true }) });
  try {
    expect(srv.port).not.toBe(busyPort);
    const res = await fetch(`http://127.0.0.1:${srv.port}/`);
    expect(res.status).toBe(200);
  } finally {
    await srv.close();
    await new Promise<void>((r) => busy.close(() => r()));
  }
});
