import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import {
  JOINED_TRANSPORTS,
  addJoinedServer,
  listJoinedServers,
  softDeleteJoinedServer,
  restoreJoinedServer,
  pinnedFingerprintMatches,
  joinedSessionBearer,
} from '../server/joined-servers';

// Spec file 03 row 166 (AUD-03-083), slice A: the ordered list of joined remote servers. Each has a pinned public
// fingerprint, a transport kind (direct, tunnel, webrtc-v2), an API address and an active flag. The session bearer is a
// sealed secret per server (the companion encrypted file). Soft delete keeps the record; restore comes back inactive.
const fresh = () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-083a-')));
  return { store, secrets: new Secrets(store) };
};
const fingerprint = 'SHA256:' + 'Ab3d'.repeat(10);
const server = (id: string) => ({
  serverId: id,
  displayName: 'Office ' + id,
  pinnedFingerprint: fingerprint,
  transportKind: 'direct' as const,
  apiAddress: 'https://office.example.test',
  sessionBearer: 'bearer-SECRET-83-' + id,
});

it('the transport kinds are direct, tunnel and webrtc-v2', () => {
  expect([...JOINED_TRANSPORTS]).toEqual(['direct', 'tunnel', 'webrtc-v2']);
});

it('servers keep their insertion order and start active; an unknown transport or non-http address is refused', () => {
  const { store, secrets } = fresh();
  addJoinedServer(store, secrets, server('s1'));
  addJoinedServer(store, secrets, { ...server('s2'), transportKind: 'webrtc-v2' as const });
  expect(listJoinedServers(store).map((s) => s.serverId)).toEqual(['s1', 's2']);
  expect(listJoinedServers(store)[0].active).toBe(true);
  expect(() => addJoinedServer(store, secrets, { ...server('s3'), transportKind: 'ftp' as any })).toThrow(/Transport kind/);
  expect(() => addJoinedServer(store, secrets, { ...server('s3'), apiAddress: 'ftp://x.test' })).toThrow(/address/);
});

it('the pinned fingerprint must match exactly', () => {
  const { store, secrets } = fresh();
  addJoinedServer(store, secrets, server('s1'));
  expect(pinnedFingerprintMatches(store, 's1', fingerprint)).toBe(true);
  expect(pinnedFingerprintMatches(store, 's1', fingerprint.slice(0, -1) + 'x')).toBe(false);
  expect(pinnedFingerprintMatches(store, 'missing', fingerprint)).toBe(false);
});

it('the session bearer is sealed: not in any plaintext store row, and readable through the sealed secret', () => {
  const { store, secrets } = fresh();
  addJoinedServer(store, secrets, server('s1'));
  expect(JSON.stringify(store.all('joinedServers'))).not.toContain('bearer-SECRET-83-s1');
  expect(joinedSessionBearer(secrets, 's1')).toBe('bearer-SECRET-83-s1');
});

it('soft delete hides the server from the default list and keeps the record; restore brings it back inactive', () => {
  const { store, secrets } = fresh();
  addJoinedServer(store, secrets, server('s1'));
  softDeleteJoinedServer(store, 's1');
  expect(listJoinedServers(store)).toHaveLength(0);
  expect(listJoinedServers(store, { includeRemoved: true })[0].removed).toBe(true);
  restoreJoinedServer(store, 's1');
  const back = listJoinedServers(store)[0];
  expect(back.removed).toBe(false);
  expect(back.active).toBe(false);
});
