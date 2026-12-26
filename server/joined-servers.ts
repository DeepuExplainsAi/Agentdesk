// Spec file 03 row 166 (AUD-03-083-A): the ordered list of joined remote servers. Records are plaintext in the store; the
// session bearer (the companion encrypted file in the spec) is a sealed secret per server.
// Decisions (spec silent): soft delete sets removed and inactive; restore clears removed and leaves the server inactive
// (the default recovery status). The fingerprint is compared exactly as pinned.
import { timingSafeEqual } from 'node:crypto';
import type { Store } from './db';
import type { Secrets } from './secrets';

export const JOINED_TRANSPORTS = ['direct', 'tunnel', 'webrtc-v2'] as const;
export type JoinedTransport = (typeof JOINED_TRANSPORTS)[number];

export type JoinedServer = {
  id: string;
  serverId: string;
  displayName: string;
  pinnedFingerprint: string;
  transportKind: JoinedTransport;
  apiAddress: string;
  active: boolean;
  removed: boolean;
  position: number;
};

type JoinInput = {
  serverId: string;
  displayName: string;
  pinnedFingerprint: string;
  transportKind: JoinedTransport;
  apiAddress: string;
  sessionBearer: string;
};

const sessionId = (serverId: string) => 'joined-session-' + serverId;

export function addJoinedServer(store: Store, secrets: Secrets, input: JoinInput): JoinedServer {
  if (!input.serverId || input.serverId.length > 64) throw new Error('Server identifier is required (up to 64 characters)');
  const displayName = (input.displayName ?? '').trim();
  if (displayName.length < 6 || displayName.length > 32) throw new Error('Server name must be 6 to 32 characters');
  if (!(JOINED_TRANSPORTS as readonly string[]).includes(input.transportKind)) throw new Error('Transport kind is not supported');
  let url: URL;
  try {
    url = new URL(input.apiAddress);
  } catch {
    throw new Error('API address is not a URL');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('API address must be http or https');
  if (store.get('joinedServers', input.serverId)) throw new Error('Server is already joined');
  if (!input.pinnedFingerprint || input.pinnedFingerprint.length < 16) throw new Error('Pinned fingerprint is required');
  const position = store.all('joinedServers').length;
  secrets.set(sessionId(input.serverId), input.sessionBearer);
  const record: JoinedServer = {
    id: input.serverId,
    serverId: input.serverId,
    displayName,
    pinnedFingerprint: input.pinnedFingerprint,
    transportKind: input.transportKind,
    apiAddress: url.toString().replace(/\/+$/, ''),
    active: true,
    removed: false,
    position,
  };
  store.put('joinedServers', record);
  return record;
}

/** The servers in joined order. Soft-deleted servers are left out unless asked for. */
export function listJoinedServers(store: Store, options: { includeRemoved?: boolean } = {}): JoinedServer[] {
  return (store.all<JoinedServer>('joinedServers') as JoinedServer[])
    .filter((s) => options.includeRemoved || !s.removed)
    .sort((a, b) => a.position - b.position);
}

export function pinnedFingerprintMatches(store: Store, serverId: string, presented: string): boolean {
  const record = store.get<JoinedServer>('joinedServers', serverId);
  if (!record) return false;
  const pinned = Buffer.from(record.pinnedFingerprint);
  const given = Buffer.from(presented);
  return pinned.length === given.length && timingSafeEqual(pinned, given);
}

export function softDeleteJoinedServer(store: Store, serverId: string): void {
  const record = store.get<JoinedServer>('joinedServers', serverId);
  if (!record) throw new Error('Server is not joined');
  store.put('joinedServers', { ...record, removed: true, active: false });
}

export function restoreJoinedServer(store: Store, serverId: string): void {
  const record = store.get<JoinedServer>('joinedServers', serverId);
  if (!record) throw new Error('Server is not joined');
  store.put('joinedServers', { ...record, removed: false, active: false });
}

export function joinedSessionBearer(secrets: Secrets, serverId: string): string | undefined {
  return secrets.get(sessionId(serverId));
}
