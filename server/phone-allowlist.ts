// Spec file 00 row 664 (AUD-00-245-L): the phone contact and group allowlists, stored as one policy record. The bridge reads it
// for every inbound message; with nothing stored the policy allows no contact and no group.
import type { Store } from './db';
import type { PhoneLinkPolicy } from './phone-link-policy';

const COLLECTION = 'phoneAllowlist';
const RECORD_ID = 'policy';

export function loadPhonePolicy(store: Store): PhoneLinkPolicy {
  const row = store.get<{ id: string; policy: PhoneLinkPolicy }>(COLLECTION, RECORD_ID);
  return row ? row.policy : { contacts: {}, groups: {} };
}

export function savePhonePolicy(store: Store, policy: PhoneLinkPolicy): void {
  store.put(COLLECTION, { id: RECORD_ID, policy });
}
