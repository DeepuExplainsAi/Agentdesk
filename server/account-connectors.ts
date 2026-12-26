// Spec file 03 row 170 (AUD-03-087-A): two connector stores. Source hosting keeps installed scopes and watch settings in
// plaintext metadata; its account and token JSON is a sealed secret. Payment keeps only its sealed merchant credential.
import type { Store } from './db';
import type { Secrets } from './secrets';

export type ConnectorKind = 'source-hosting' | 'payment';
export type ConnectorTokens = { accessToken: string; refreshToken?: string };
export type ConnectorOptions = { scopes?: string[]; watchRepositories?: string[] };

const SCOPE_LIMIT = 64;
const REPO = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const collection = (kind: ConnectorKind) => (kind === 'source-hosting' ? 'connectorSourceHosting' : 'connectorPayment');
const tokenId = (kind: ConnectorKind) => `connector-${kind}-tokens`;

export function saveAccount(
  store: Store,
  secrets: Secrets,
  kind: ConnectorKind,
  accountId: string,
  tokens: ConnectorTokens,
  options: ConnectorOptions,
): void {
  if (!accountId) throw new Error('Account identifier is required');
  if (!tokens.accessToken) throw new Error('Access token is required');
  if (kind === 'payment' && (options.scopes?.length || options.watchRepositories?.length))
    throw new Error('Payment connectors have no scopes or watch settings');
  const scopes = options.scopes ?? [];
  if (scopes.length > SCOPE_LIMIT) throw new Error(`Installed scopes are limited to ${SCOPE_LIMIT}`);
  if (new Set(scopes).size !== scopes.length) throw new Error('Installed scopes must be unique (duplicate)');
  for (const repo of options.watchRepositories ?? [])
    if (!REPO.test(repo)) throw new Error('Watched repository must be owner/name');
  secrets.set(tokenId(kind), JSON.stringify(tokens));
  store.put(collection(kind), {
    id: 'account',
    accountId,
    scopes,
    watchRepositories: options.watchRepositories ?? [],
  });
}

export function loadAccount(store: Store, kind: ConnectorKind) {
  const row = store.get<any>(collection(kind), 'account');
  if (!row) return undefined;
  return { accountId: row.accountId as string, scopes: row.scopes as string[], watchRepositories: row.watchRepositories as string[] };
}

export function accountToken(secrets: Secrets, kind: ConnectorKind): ConnectorTokens | undefined {
  const raw = secrets.get(tokenId(kind));
  return raw === undefined ? undefined : (JSON.parse(raw) as ConnectorTokens);
}
