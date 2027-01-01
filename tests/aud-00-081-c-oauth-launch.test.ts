import { it, expect } from 'vitest';
import { buildOAuthStart, launchSignIn } from '../server/provider-signin';

// Spec file 00 (AUD-00-081-C): OAuth browser launch. Each start gets a fresh state; if the browser
// cannot be opened, the address is returned for the user to copy instead of failing the sign-in.
const base = { authorizeUrl: 'https://auth.example.test/authorize', clientId: 'client-1', redirectUri: 'http://127.0.0.1:28417/callback' };

it('builds an authorization address with a fresh state each time', () => {
  const a = buildOAuthStart(base);
  const b = buildOAuthStart(base);
  const url = new URL(a.url);
  expect(url.searchParams.get('response_type')).toBe('code');
  expect(url.searchParams.get('client_id')).toBe('client-1');
  expect(url.searchParams.get('state')).toBe(a.state);
  expect(a.state).toMatch(/^[0-9a-f]{64}$/);
  expect(b.state).not.toBe(a.state);
});

it('refuses an authorize address that is plain HTTP and not loopback', () => {
  expect(() => buildOAuthStart({ ...base, authorizeUrl: 'http://auth.example.test/authorize' })).toThrow(/HTTPS/);
});

it('launches the browser and reports success', async () => {
  const opened: string[] = [];
  const result = await launchSignIn('https://auth.example.test/authorize?x=1', async (url) => {
    opened.push(url);
  });
  expect(result).toEqual({ launched: true, url: 'https://auth.example.test/authorize?x=1' });
  expect(opened).toEqual(['https://auth.example.test/authorize?x=1']);
});

it('falls back to a copyable address when the browser cannot open', async () => {
  const result = await launchSignIn('https://auth.example.test/authorize?x=2', async () => {
    throw new Error('no browser');
  });
  expect(result).toEqual({ launched: false, copyUrl: 'https://auth.example.test/authorize?x=2' });
});
