import { it, expect } from 'vitest';
import { startLoopbackReceiver } from '../server/loopback-callback';

// Spec file 00 row 231 (AUD-00-231): an ephemeral localhost listener captures the OAuth code for an MCP server login.
// The existing receiver (row 233) is the mechanism: loopback bind, state must match, one callback only, then it closes.
it('binds an ephemeral loopback port and returns the code for a matching state', async () => {
  const receiver = await startLoopbackReceiver({ expectedState: 's-1', timeoutMs: 5000 });
  expect(receiver.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/callback$/);
  expect(Number(new URL(receiver.url).port)).toBeGreaterThan(0);
  const response = await fetch(`${receiver.url}?state=s-1&code=abc`);
  expect(response.status).toBe(200);
  await expect(receiver.result).resolves.toEqual({ code: 'abc' });
  receiver.close();
});

it('refuses a callback whose state does not match and keeps waiting for the right one', async () => {
  const receiver = await startLoopbackReceiver({ expectedState: 's-2', timeoutMs: 5000 });
  expect((await fetch(`${receiver.url}?state=wrong&code=x`)).status).toBe(400);
  expect((await fetch(`${receiver.url}?state=s-2&code=ok`)).status).toBe(200);
  await expect(receiver.result).resolves.toEqual({ code: 'ok' });
  receiver.close();
});

it('answers a second callback with 410 and rejects when no callback arrives in time', async () => {
  const done = await startLoopbackReceiver({ expectedState: 's-3', timeoutMs: 5000 });
  await fetch(`${done.url}?state=s-3&code=one`);
  expect((await fetch(`${done.url}?state=s-3&code=two`)).status).toBe(410);
  await done.result;
  done.close();

  const slow = await startLoopbackReceiver({ expectedState: 's-4', timeoutMs: 50 });
  await expect(slow.result).rejects.toThrow('Sign-in timed out');
  slow.close();
});
