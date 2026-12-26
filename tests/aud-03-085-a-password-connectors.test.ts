import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import {
  CONNECTOR_SLOTS,
  saveConnector,
  loadConnector,
  connectorToken,
} from '../server/password-connectors';

// Spec file 03 row 168 (AUD-03-085), slice A: three dedicated versioned stores (slots A, B, C). Each holds the connection
// state, the vault server address, the account selector, and the named-pipe IPC name. The service token is sealed. The
// spec names no products for the slots, so the slots are letters only.
const fresh = () => {
  const store = new Store(mkdtempSync(join(tmpdir(), 'ad-085a-')));
  return { store, secrets: new Secrets(store) };
};
const settings = {
  state: 'connected' as const,
  vaultServerAddress: 'http://127.0.0.1:8200',
  accountSelector: 'work-account',
  pipeName: 'agentdesk-pm-a',
};

it('there are exactly three slots, A, B and C', () => {
  expect([...CONNECTOR_SLOTS]).toEqual(['A', 'B', 'C']);
});

it('each slot is its own versioned store; saving A does not change B', () => {
  const { store, secrets } = fresh();
  saveConnector(store, secrets, 'A', settings, 'token-A-85');
  expect(loadConnector(store, 'A')).toMatchObject({ version: 1, state: 'connected', accountSelector: 'work-account' });
  expect(loadConnector(store, 'B')).toBeUndefined();
  expect(store.all('passwordConnectorA')).toHaveLength(1);
  expect(store.all('passwordConnectorB')).toHaveLength(0);
});

it('the service token is sealed: not in any plaintext store row, and readable through the sealed secret', () => {
  const { store, secrets } = fresh();
  saveConnector(store, secrets, 'B', { ...settings, pipeName: 'agentdesk-pm-b' }, 'token-B-SECRET-85');
  expect(JSON.stringify(store.all('passwordConnectorB'))).not.toContain('token-B-SECRET-85');
  expect(connectorToken(secrets, 'B')).toBe('token-B-SECRET-85');
});

it('the vault address must be an http or https URL; the pipe name must be a safe identifier; the slot must exist', () => {
  const { store, secrets } = fresh();
  expect(() => saveConnector(store, secrets, 'A', { ...settings, vaultServerAddress: 'not a url' }, 't')).toThrow(/address/);
  expect(() => saveConnector(store, secrets, 'A', { ...settings, pipeName: '../escape' }, 't')).toThrow(/pipe/);
  expect(() => saveConnector(store, secrets, 'D' as any, settings, 't')).toThrow(/slot/);
});

it('an unknown record version is refused', () => {
  const { store, secrets } = fresh();
  saveConnector(store, secrets, 'C', settings, 't');
  store.put('passwordConnectorC', { ...(store.get<any>('passwordConnectorC', 'config') as object), id: 'config', version: 7 });
  expect(() => loadConnector(store, 'C')).toThrow(/version/);
});
