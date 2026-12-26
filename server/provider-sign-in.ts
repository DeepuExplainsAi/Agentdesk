// Spec file 01 section 7.2 (AUD-03-112): a provider counts as signed in when it is environment-managed or its key pool
// holds at least one key. Reads the store and the vault only.
import type { Store } from './db';
import type { Secrets } from './secrets';

export function providerSignedIn(store: Store, secrets: Secrets, providerId: string): boolean {
  const provider = store.get<any>('providers', providerId);
  if (!provider) return false;
  // The offline demo provider needs no credential.
  if (provider.environmentManaged || provider.kind === 'demo') return true;
  // A provider saved with one API key (provider.save apiKey) keeps it under 'provider-<id>'.
  if (secrets.get('provider-' + providerId)) return true;
  try {
    const keys = JSON.parse(secrets.get('pool-' + providerId) || '[]');
    return Array.isArray(keys) && keys.length > 0;
  } catch {
    return false;
  }
}
