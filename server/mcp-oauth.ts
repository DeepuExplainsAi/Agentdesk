import { AccountRenewal } from './account-renewal';
import { createHash, randomBytes } from 'node:crypto';
import { uid, type Core } from './core';
import type { Secrets } from './secrets';
import { customProviderFetch, resolvePublicUrl } from './network-policy';
import { PublicError } from './public-error';
import { OAUTH_TIMINGS } from './oauth-refresh';
const hash = (s: string) => createHash('sha256').update(s).digest('base64url');
export function registerMcpOAuth(core: Core, secrets: Secrets) {
  const renewal = new AccountRenewal({
    get: (id) => core.require<any>('mcpAccounts', id),
    save: (account) => core.store.put('mcpAccounts', account),
    vault: secrets,
    transport: customProviderFetch,
  });
  core.handlers.set('mcp.renew', async ({ id }) => ({ outcome: await renewal.beforeUse(id) }));
  core.handlers.set('mcp.oauthstart', async (input) => {
    core.require('mcpServers', input.serverId);
    for (const endpoint of [
      input.authorizeUrl,
      input.tokenUrl,
      ...(input.revokeUrl ? [input.revokeUrl] : []),
    ]) {
      const u = new URL(endpoint);
      if (u.search || u.hash || u.username || u.password)
        throw new PublicError('OAuth endpoints must not contain query, fragment or credentials');
      if (
        u.protocol !== 'https:' &&
        !(
          process.env.AGENTDESK_ALLOW_LOCAL_PROVIDERS === '1' &&
          u.protocol === 'http:' &&
          ['127.0.0.1', 'localhost'].includes(u.hostname)
        )
      )
        throw new PublicError('OAuth endpoints require HTTPS');
      if (!(
        process.env.AGENTDESK_ALLOW_LOCAL_PROVIDERS === '1' &&
        ['127.0.0.1', 'localhost'].includes(u.hostname)
      ))
        await resolvePublicUrl(endpoint);
    }
    const state = randomBytes(32).toString('hex'),
      verifier = randomBytes(48).toString('base64url');
    // AUD-00-140-B: the client secret goes to the vault under the state key; the pending record keeps only the rest.
    const { clientSecret, ...pending } = input;
    secrets.set(
      'oauth-' + hash(state),
      JSON.stringify({ ...pending, verifier, expiresAt: Date.now() + 300000 }),
    );
    if (clientSecret) secrets.set('oauth-client-secret-' + hash(state), clientSecret);
    const url = new URL(input.authorizeUrl);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: input.clientId,
      redirect_uri: input.redirectUri,
      state,
      code_challenge: hash(verifier),
      code_challenge_method: 'S256',
      ...(input.scopes?.length ? { scope: input.scopes.join(' ') } : {}),
    }).toString();
    return { authorizeUrl: url.toString(), state, expiresIn: 300 };
  });
  core.handlers.set('mcp.oauthfinish', async ({ state, code }) => {
    const key = 'oauth-' + hash(state),
      encoded = secrets.get(key);
    if (!encoded) throw new PublicError('OAuth state expired or used');
    secrets.remove(key);
    const input = JSON.parse(encoded);
    // AUD-00-140-B: the client secret is read once and removed with the state, whether or not the exchange succeeds.
    const clientSecretKey = 'oauth-client-secret-' + hash(state);
    const clientSecret = secrets.get(clientSecretKey);
    secrets.remove(clientSecretKey);
    if (input.expiresAt < Date.now()) throw new PublicError('OAuth state expired');
    const response = await customProviderFetch(input.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: input.redirectUri,
        client_id: input.clientId,
        code_verifier: input.verifier,
        ...(clientSecret ? { client_secret: clientSecret } : {}),
      }),
      signal: AbortSignal.timeout(OAUTH_TIMINGS.tokenTimeoutMs),
    });
    if (!response.ok) throw new PublicError('OAuth token exchange refused');
    const reader = response.body?.getReader();
    if (!reader) throw new PublicError('Empty OAuth response');
    let size = 0;
    const chunks = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 64000) throw new PublicError('OAuth response too large');
        chunks.push(Buffer.from(value));
      }
    } finally {
      await reader.cancel();
    }
    const data = JSON.parse(Buffer.concat(chunks).toString());
    if (typeof data.access_token !== 'string' || data.access_token.length > 8000)
      throw new PublicError('OAuth access token missing');
    const id = uid('account');
    secrets.set('mcp-account-' + id, data.access_token);
    if (typeof data.refresh_token === 'string' && data.refresh_token.length <= 8000)
      secrets.set('mcp-refresh-' + id, data.refresh_token);
    return core.store.put('mcpAccounts', {
      id,
      serverId: input.serverId,
      tokenUrl: input.tokenUrl,
      revokeUrl: input.revokeUrl,
      clientId: input.clientId,
      name: input.name,
      createdAt: Date.now(),
      expiresAt:
        typeof data.expires_in === 'number'
          ? Date.now() + Math.max(0, data.expires_in) * 1000
          : undefined,
    });
  });
  core.handlers.set('mcp.accountdelete', async ({ id }) => {
    const account = core.require<import('./account-renewal').Account>('mcpAccounts', id);
    core.store.put('mcpAccounts', { ...account, signInNeeded: true });
    await renewal.revoke(id);
    for (const target of core.store.all<any>('mcpTargets'))
      if (target.accountId === id) core.store.remove('mcpTargets', target.id);
    core.store.remove('mcpAccounts', id);
    return { ok: true };
  });
}
