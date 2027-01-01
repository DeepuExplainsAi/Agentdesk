import { describe, it, expect } from 'vitest';
import { oauthAppFormAllowed } from '../server/oauth-app-form';

// Spec file 00 row 140: registering an OAuth app takes a client id, a client secret and scopes. Field limits are the
// ones in the browser bounds: client id 1,024 characters, secret 4,096, scopes 2,048. The client id is required.
describe('AUD-00-140-A OAuth app registration fields', () => {
  it('accepts a complete registration within the limits', () => {
    expect(oauthAppFormAllowed({ clientId: 'abc', clientSecret: 'shh', scopes: 'read write' })).toEqual({ ok: true });
  });

  it('requires a client id', () => {
    expect(oauthAppFormAllowed({ clientId: '', clientSecret: 'shh', scopes: '' })).toEqual({
      ok: false,
      field: 'clientId',
    });
  });

  it('refuses an over-long client id, secret or scope list and names the field', () => {
    expect(oauthAppFormAllowed({ clientId: 'a'.repeat(1025), clientSecret: 's', scopes: '' })).toEqual({
      ok: false,
      field: 'clientId',
    });
    expect(oauthAppFormAllowed({ clientId: 'a', clientSecret: 's'.repeat(4097), scopes: '' })).toEqual({
      ok: false,
      field: 'clientSecret',
    });
    expect(oauthAppFormAllowed({ clientId: 'a', clientSecret: 's', scopes: 'c'.repeat(2049) })).toEqual({
      ok: false,
      field: 'scopes',
    });
  });
});
