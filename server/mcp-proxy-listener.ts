// Spec file 03 row 081 (AUD-03-081-B): starts the MCP OAuth proxy on the loopback port saved in the sealed proxy settings. The
// bearer that the gate checks is the route's HMAC under the sealed signing key.
import type { Secrets } from './secrets';
import { loadProxySettings, proxyBearer } from './mcp-proxy-settings';
import { startOAuthProxy, type OAuthProxy } from './oauth-proxy';

export async function startMcpProxy(secrets: Secrets, upstream: string): Promise<OAuthProxy> {
  const settings = loadProxySettings(secrets);
  return startOAuthProxy({
    upstream,
    bearer: proxyBearer(settings.signingKey, upstream),
    port: settings.port ?? 0,
  });
}
