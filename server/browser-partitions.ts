// Spec file 01 row 42 (AUD-01-014-A): a named browser profile maps to a 32-character hex partition identifier. The identifier
// is a SHA-256 digest of the name, so the same name always gives the same partition and the name itself is not stored in
// the partition key.
import { createHash } from 'node:crypto';

export const PROFILE_ID_PATTERN = /^[0-9a-f]{32}$/;

export function profileIdForName(name: string): string {
  if (typeof name !== 'string' || name.length === 0) throw new Error('Profile name is required');
  return createHash('sha256').update('agentdesk-browser-profile\0' + name).digest('hex').slice(0, 32);
}

// Spec file 01 (AUD-01-014-C): temporary private tabs share one ephemeral in-memory partition.
// The partition is kept apart from agent contexts and purged once the last tab holding it closes.
const PRIVATE_PARTITION_KEY = 'ephemeral:private-session';

export class EphemeralPartitions {
  private readonly holders = new Map<string, Set<string>>();

  open(tabId: string): string {
    const set = this.holders.get(PRIVATE_PARTITION_KEY) ?? new Set<string>();
    set.add(tabId);
    this.holders.set(PRIVATE_PARTITION_KEY, set);
    return PRIVATE_PARTITION_KEY;
  }

  close(tabId: string): { purged: boolean } {
    const set = this.holders.get(PRIVATE_PARTITION_KEY);
    if (!set) return { purged: false };
    set.delete(tabId);
    if (set.size > 0) return { purged: false };
    this.holders.delete(PRIVATE_PARTITION_KEY);
    return { purged: true };
  }

  isLive(key: string): boolean {
    return this.holders.has(key);
  }
}
