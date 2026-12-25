// Spec file 01 row 42 (AUD-01-014-A): a named browser profile maps to a 32-character hex partition identifier. The identifier
// is a SHA-256 digest of the name, so the same name always gives the same partition and the name itself is not stored in
// the partition key.
import { createHash } from 'node:crypto';

export const PROFILE_ID_PATTERN = /^[0-9a-f]{32}$/;

export function profileIdForName(name: string): string {
  if (typeof name !== 'string' || name.length === 0) throw new Error('Profile name is required');
  return createHash('sha256').update('agentdesk-browser-profile\0' + name).digest('hex').slice(0, 32);
}
