// Spec file 00 row 245 (AUD-00-245-G): the persisted phone link. The state is kept in the database; the link key is kept in
// the secret store (sealed). A pairing code is held in memory only, so a restart drops a pairing in progress.
import type { Store } from './db';
import type { Secrets } from './secrets';
import { createPhoneLink, type PhoneLinkState } from './phone-link';

const COLLECTION = 'phoneLink';
const RECORD_ID = 'link';
export const PHONE_LINK_KEY_SECRET = 'phone-link-key';

export function phoneLinkService(store: Store, secrets: Secrets) {
  const saved = store.get<{ id: string; state: PhoneLinkState }>(COLLECTION, RECORD_ID);
  const link = createPhoneLink(saved?.state ?? 'unpaired');
  const persist = () => {
    const state = link.state === 'pairing' ? 'unpaired' : link.state;
    store.put(COLLECTION, { id: RECORD_ID, state });
  };
  return {
    get state(): PhoneLinkState {
      return link.state;
    },
    startPairing(now: number) {
      return link.startPairing(now);
    },
    confirm(candidate: string, linkKey: string, now: number) {
      const result = link.confirm(candidate, linkKey, now);
      secrets.set(PHONE_LINK_KEY_SECRET, linkKey);
      persist();
      return result;
    },
    revoke() {
      link.revoke();
      secrets.remove(PHONE_LINK_KEY_SECRET);
      persist();
    },
    /** The sealed link key, or an empty string when no key is held. */
    linkKey(): string {
      return secrets.get(PHONE_LINK_KEY_SECRET) ?? '';
    },
  };
}
