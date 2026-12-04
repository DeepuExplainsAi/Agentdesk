import type { APIRequestContext } from '@playwright/test';
/** Explicit fixture account in disposable databases only. Never a server default/bypass. */
export async function fixtureLogin(request: APIRequestContext, base = '') {
  const status = await (await request.get(base + '/api/session')).json();
  if (status.user) return status;
  const action = status.setupRequired ? 'setup' : 'login';
  let response = await request.post(base + '/api/auth/' + action, {
    data: { email: 'audit-owner@example.test', password: 'Disposable-fixture-password-825!' },
    headers: { Origin: base || 'http://127.0.0.1:3002' },
  });
  if (!response.ok() && action === 'setup')
    response = await request.post(base + '/api/auth/login', {
      data: { email: 'audit-owner@example.test', password: 'Disposable-fixture-password-825!' },
      headers: { Origin: base || 'http://127.0.0.1:3002' },
    });
  if (!response.ok()) throw new Error('Fixture sign-in failed: ' + response.status());
  return response.json();
}
