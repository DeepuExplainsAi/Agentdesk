import { it, expect } from 'vitest';
import { request } from 'node:http';
import { startLoopbackReceiver } from '../server/loopback-callback';

// Spec file 00, row 233 (General Loopback Auth Callback HTTP Server): a temporary loopback receiver
// accepts one callback that carries the expected state. It listens on 127.0.0.1 only.
function get(url: string) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const req = request(url, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode || 0, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

it('accepts one callback with the expected state and refuses others', async () => {
  const receiver = await startLoopbackReceiver({ expectedState: 'st-123', timeoutMs: 5000 });
  expect(receiver.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/callback$/);
  const wrong = await get(receiver.url + '?state=nope&code=x');
  expect(wrong.status).toBe(400);
  const ok = await get(receiver.url + '?state=st-123&code=abc');
  expect(ok.status).toBe(200);
  expect(ok.body).toContain('You can close this window');
  await expect(receiver.result).resolves.toEqual({ code: 'abc' });
  const late = await get(receiver.url + '?state=st-123&code=again').catch(() => undefined);
  expect(late === undefined || late.status !== 200).toBe(true);
});

it('times out and closes when no valid callback arrives', async () => {
  const receiver = await startLoopbackReceiver({ expectedState: 'st-9', timeoutMs: 50 });
  await expect(receiver.result).rejects.toThrow(/timed out/i);
});
