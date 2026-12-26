// Spec file 03 row 077 (AUD-03-077-C): what a request to a custom endpoint uses. The credential is the endpoint's own sealed
// key; the declared headers are added to the request, except the two headers the request sets itself.
import type { Store } from './db';
import type { Secrets } from './secrets';
import { customEndpointSecretId, loadCustomEndpoint } from './custom-endpoints';

const RESERVED = /^(authorization|content-type)$/i;

/** The key for a provider: a custom endpoint's sealed key when one is saved for it, otherwise the provider's own key. */
export function providerCredential(store: Store, secrets: Secrets, providerId: string): string | undefined {
  return loadCustomEndpoint(store, providerId)
    ? secrets.get(customEndpointSecretId(providerId))
    : secrets.get('provider-' + providerId);
}

/** The declared headers of a custom endpoint, minus the headers the request sets itself. */
export function providerExtraHeaders(store: Store, providerId: string): Record<string, string> {
  const endpoint = loadCustomEndpoint(store, providerId);
  const out: Record<string, string> = {};
  for (const header of endpoint?.headers ?? []) {
    if (!RESERVED.test(header.name)) out[header.name] = header.value;
  }
  return out;
}
