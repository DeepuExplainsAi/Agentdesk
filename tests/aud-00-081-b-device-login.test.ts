import { it, expect } from 'vitest';
import { startDeviceLogin, type FormPoster } from '../server/provider-signin';

// Spec file 00 (AUD-00-081-B): device-code login shows the verification code and the polling state.
// Endpoints come from the provider configuration; the poster is injected so tests need no network.
const endpoints = { deviceUrl: 'https://auth.example.test/device', tokenUrl: 'https://auth.example.test/token' };

function scripted(replies: Array<Record<string, unknown>>): FormPoster & { calls: Array<[string, Record<string, string>]> } {
  const calls: Array<[string, Record<string, string>]> = [];
  const poster = (async (url: string, form: Record<string, string>) => {
    calls.push([url, form]);
    return replies.shift() ?? {};
  }) as FormPoster & { calls: typeof calls };
  poster.calls = calls;
  return poster;
}

const start = { device_code: 'dev-1', user_code: 'WDJB-MJHT', verification_uri: 'https://auth.example.test/verify', interval: 5, expires_in: 900 };

it('shows the user code and verification address from the device request', async () => {
  const poster = scripted([start]);
  const session = await startDeviceLogin(endpoints, poster, 'client-1');
  expect(session.userCode).toBe('WDJB-MJHT');
  expect(session.verificationUri).toBe('https://auth.example.test/verify');
  expect(session.state).toBe('waiting');
  expect(poster.calls[0][0]).toBe(endpoints.deviceUrl);
});

it('reports waiting while pending, then approved with the token', async () => {
  const poster = scripted([start, { error: 'authorization_pending' }, { access_token: 'tok-1' }]);
  const session = await startDeviceLogin(endpoints, poster, 'client-1');
  expect(await session.poll()).toBe('waiting');
  expect(await session.poll()).toBe('approved');
  expect(session.token).toBe('tok-1');
});

it('slow_down lengthens the polling interval by five seconds', async () => {
  const poster = scripted([start, { error: 'slow_down' }]);
  const session = await startDeviceLogin(endpoints, poster, 'client-1');
  await session.poll();
  expect(session.intervalSeconds).toBe(10);
});

it('reports denied and expired from the provider', async () => {
  const denied = await startDeviceLogin(endpoints, scripted([start, { error: 'access_denied' }]), 'c');
  expect(await denied.poll()).toBe('denied');
  const expired = await startDeviceLogin(endpoints, scripted([start, { error: 'expired_token' }]), 'c');
  expect(await expired.poll()).toBe('expired');
});

it('refuses a verification address that is not HTTPS', async () => {
  const poster = scripted([{ ...start, verification_uri: 'http://auth.example.test/verify' }]);
  await expect(startDeviceLogin(endpoints, poster, 'client-1')).rejects.toThrow(/HTTPS/);
});
