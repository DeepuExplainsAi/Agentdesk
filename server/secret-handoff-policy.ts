// Spec file 00 row 656 (AUD-00-239-C): who may read the handoff and what they may read. A paired extension device is one the
// extension service knows by its token. Only items registered for handoff are returned; any other stored secret stays put.
import type { Store } from './db';
import type { Secrets } from './secrets';

const COLLECTION = 'passwordHandoffItems';

export function registerHandoffItem(store: Store, itemId: string, secretId: string) {
  store.put(COLLECTION, { id: itemId, secretId });
}

export function handoffPolicy(extension: { device(token: string): unknown }, store: Store, secrets: Secrets) {
  return {
    isPaired(token: string): boolean {
      if (!token) return false;
      try {
        return extension.device(token) !== undefined;
      } catch {
        return false;
      }
    },
    lookup(itemId: string): string | undefined {
      const row = store.get<{ id: string; secretId: string }>(COLLECTION, itemId);
      return row ? secrets.get(row.secretId) : undefined;
    },
  };
}
