import { it, expect } from 'vitest';
import { request, createServer } from 'node:http';
import {
  startOAuthCallback,
  OAUTH_CALLBACK_PORT,
  OAUTH_FORM_CAP_BYTES,
} from '../server/oauth-callback-server';

// Spec file 01 row 12: the OAuth redirect callback listens on 127.0.0.1, port 28417 preferred, else an ephemeral
// loopback port. It accepts only a loopback Host, checks the OAuth state, and caps the callback form at 16 KiB.
function get(
  port: number,
  path: string,
  host = `127.0.0.1:${port}`,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: '127.0.0.1', port, path, method: 'GET', headers: { Host: host }, agent: false },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
      },
    );
    req.on('error', reject);
    req.end();
  });
}

it('declares the preferred port and the 16 KiB form cap', () => {
  expect(OAUTH_CALLBACK_PORT).toBe(28417);
  expect(OAUTH_FORM_CAP_BYTES).toBe(16 * 1024);
});

it('resolves with the code when the state matches and the Host is loopback', async () => {
  const cb = await startOAuthCallback({ expectedState: 'state-1' });
  const waiting = cb.waitForCode();
  const res = await get(cb.port, '/callback?code=abc&state=state-1');
  expect(res.status).toBe(200);
  await expect(waiting).resolves.toEqual({ code: 'abc' });
  await cb.close();
});

it('refuses a wrong state with 400 and keeps waiting for the right one', async () => {
  const cb = await startOAuthCallback({ expectedState: 'good' });
  const waiting = cb.waitForCode();
  expect((await get(cb.port, '/callback?code=abc&state=bad')).status).toBe(400);
  expect((await get(cb.port, '/callback?code=abc&state=good')).status).toBe(200);
  await expect(waiting).resolves.toEqual({ code: 'abc' });
  await cb.close();
});

it('refuses a non-loopback Host header with 403', async () => {
  const cb = await startOAuthCallback({ expectedState: 's' });
  const res = await get(cb.port, '/callback?code=abc&state=s', 'evil.example');
  expect(res.status).toBe(403);
  await cb.close();
});

it('refuses a callback request over the 16 KiB header cap with 431', async () => {
  const cb = await startOAuthCallback({ expectedState: 's' });
  const res = await get(cb.port, '/callback?code=' + 'x'.repeat(OAUTH_FORM_CAP_BYTES) + '&state=s');
  expect(res.status).toBe(431); // Node enforces maxHeaderSize = OAUTH_FORM_CAP_BYTES before the handler runs
  await cb.close();
});

it('falls back to an ephemeral loopback port when 28417 is taken', async () => {
  const blocker = createServer();
  await new Promise<void>((resolve, reject) => {
    blocker.once('error', reject);
    blocker.listen(OAUTH_CALLBACK_PORT, '127.0.0.1', () => resolve());
  });
  const cb = await startOAuthCallback({ expectedState: 's' });
  expect(cb.port).not.toBe(OAUTH_CALLBACK_PORT);
  expect(cb.port).toBeGreaterThan(0);
  await cb.close();
  await new Promise<void>((resolve) => blocker.close(() => resolve()));
});
