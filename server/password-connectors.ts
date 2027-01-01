// Spec file 03 row 168 (AUD-03-085-A): three dedicated versioned connector stores (slots A, B and C). Each slot keeps its
// connection state, vault server address, account selector and named-pipe name in its own store collection; the service
// token is a sealed secret. The spec names no products for the slots.
import type { Store } from './db';
import type { Secrets } from './secrets';

export const CONNECTOR_SLOTS = ['A', 'B', 'C'] as const;
export type ConnectorSlot = (typeof CONNECTOR_SLOTS)[number];
export const CONNECTOR_VERSION = 1;
const PIPE_NAME = /^[A-Za-z0-9._-]{1,128}$/;

export type ConnectorSettings = {
  state: 'disconnected' | 'connected';
  vaultServerAddress: string;
  accountSelector: string;
  pipeName: string;
};
export type ConnectorRecord = ConnectorSettings & { id: 'config'; version: number };

const collection = (slot: ConnectorSlot) => `passwordConnector${slot}`;
const tokenId = (slot: ConnectorSlot) => `password-connector-${slot}-token`;

function checkSlot(slot: string): asserts slot is ConnectorSlot {
  if (!(CONNECTOR_SLOTS as readonly string[]).includes(slot)) throw new Error('Connector slot must be A, B or C');
}

export function saveConnector(store: Store, secrets: Secrets, slot: ConnectorSlot, settings: ConnectorSettings, token: string): void {
  checkSlot(slot);
  let url: URL;
  try {
    url = new URL(settings.vaultServerAddress);
  } catch {
    throw new Error('Vault server address is not a URL');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Vault server address must be http or https');
  if (!PIPE_NAME.test(settings.pipeName)) throw new Error('Named pipe name is not a safe identifier');
  if (!settings.accountSelector || settings.accountSelector.length > 256) throw new Error('Account selector is required (up to 256 characters)');
  if (!token) throw new Error('Service token is required');
  secrets.set(tokenId(slot), token);
  store.put(collection(slot), {
    id: 'config',
    version: CONNECTOR_VERSION,
    ...settings,
    vaultServerAddress: url.toString().replace(/\/+$/, ''),
  });
}

export function loadConnector(store: Store, slot: ConnectorSlot): ConnectorRecord | undefined {
  checkSlot(slot);
  const row = store.get<ConnectorRecord>(collection(slot), 'config');
  if (!row) return undefined;
  if (row.version !== CONNECTOR_VERSION) throw new Error('Unsupported connector store version');
  return row;
}

export function connectorToken(secrets: Secrets, slot: ConnectorSlot): string | undefined {
  checkSlot(slot);
  return secrets.get(tokenId(slot));
}
