import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commandSchemas } from '../shared/contracts';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { addJoinedServer } from '../server/joined-servers';

// Spec file 04 section 12 (AUD-04-001-B): server names are 6 to 32 characters.
const schema = (commandSchemas as any)['joinedServer.join'];
const fingerprint = 'SHA256:' + 'Ab3d'.repeat(10);
const joinInput = (displayName: string) => ({
  serverId: 'srv-1',
  displayName,
  pinnedFingerprint: fingerprint,
  transportKind: 'direct' as const,
  apiAddress: 'https://office.example.test',
  sessionBearer: 'bearer-SECRET-04001',
});

it('the command accepts server names of 6 to 32 characters', () => {
  expect(schema.safeParse(joinInput('Labsrv')).success).toBe(true);
  expect(schema.safeParse(joinInput('a'.repeat(32))).success).toBe(true);
});

it('the command refuses server names shorter than 6 or longer than 32 characters', () => {
  expect(schema.safeParse(joinInput('Lab s')).success).toBe(false);
  expect(schema.safeParse(joinInput('a'.repeat(33))).success).toBe(false);
});

it('the join service applies the same bounds', () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-04001b-')));
  const secrets = new Secrets(store);
  expect(() => addJoinedServer(store, secrets, joinInput('Lab s'))).toThrow(/6 to 32/);
  expect(() => addJoinedServer(store, secrets, joinInput('a'.repeat(33)))).toThrow(/6 to 32/);
  expect(addJoinedServer(store, secrets, joinInput('Labsrv')).displayName).toBe('Labsrv');
});
