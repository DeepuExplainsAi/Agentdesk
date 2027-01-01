import { OAUTH_TIMINGS } from './oauth-refresh';

export type RenewalOutcome = 'renewed' | 'sign-in needed' | 'unchanged on network error';
export type Account = {
  id: string;
  serverId: string;
  expiresAt?: number;
  tokenUrl?: string;
  revokeUrl?: string;
  clientId?: string;
  signInNeeded?: boolean;
};
type Vault = {
  get(key: string): string | undefined;
  set(key: string, value: string): unknown;
  remove(key: string): unknown;
};
export class AccountRenewal {
  private signedOut = new Set<string>();
  private pending = new Map<string, Promise<RenewalOutcome | undefined>>();
  constructor(
    readonly options: {
      get: (id: string) => Account;
      save: (account: Account) => unknown;
      vault: Vault;
      transport: (url: string, init?: RequestInit) => Promise<Response>;
      now?: () => number;
      /** Refresh-ahead window; defaults to OAUTH_TIMINGS.refreshAheadMs. */
      timings?: { refreshAheadMs: number };
    },
  ) {}
  beforeUse(id: string): Promise<RenewalOutcome | undefined> {
    if (this.signedOut.has(id)) return Promise.resolve('sign-in needed');
    const pending = this.pending.get(id);
    if (pending) return pending;
    const work = this.renew(id).finally(() => this.pending.delete(id));
    this.pending.set(id, work);
    return work;
  }
  private async renew(id: string): Promise<RenewalOutcome | undefined> {
    const { vault, transport } = this.options,
      account = this.options.get(id),
      now = this.options.now?.() ?? Date.now();
    if (account.signInNeeded) return 'sign-in needed';
    const aheadMs = this.options.timings?.refreshAheadMs ?? OAUTH_TIMINGS.refreshAheadMs;
    if (!account.expiresAt || account.expiresAt > now + aheadMs) return undefined;
    const refresh = vault.get('mcp-refresh-' + id);
    const signIn = () => {
      this.options.save({ ...account, signInNeeded: true });
      return 'sign-in needed' as const;
    };
    if (!refresh || !account.tokenUrl || !account.clientId) return signIn();
    try {
      const response = await transport(account.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refresh,
          client_id: account.clientId,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (response.status === 400 || response.status === 401) return signIn();
      if (!response.ok) return 'unchanged on network error';
      const reader = response.body?.getReader();
      if (!reader) return 'unchanged on network error';
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.length;
          if (size > 64000) return 'unchanged on network error';
          chunks.push(part.value);
        }
      } finally {
        await reader.cancel();
      }
      const text = new TextDecoder().decode(Buffer.concat(chunks));
      const value = JSON.parse(text);
      if (
        typeof value.access_token !== 'string' ||
        !value.access_token ||
        value.access_token.length > 8000
      )
        return signIn();
      if (this.signedOut.has(id)) return 'sign-in needed';
      vault.set('mcp-account-' + id, value.access_token);
      if (typeof value.refresh_token === 'string' && value.refresh_token.length <= 8000)
        vault.set('mcp-refresh-' + id, value.refresh_token);
      this.options.save({
        ...account,
        signInNeeded: false,
        expiresAt:
          typeof value.expires_in === 'number' && Number.isFinite(value.expires_in)
            ? now + Math.max(0, value.expires_in) * 1000
            : undefined,
      });
      return 'renewed';
    } catch {
      return 'unchanged on network error';
    }
  }
  async revoke(id: string) {
    this.signedOut.add(id);
    await this.pending.get(id);
    const account = this.options.get(id),
      { vault, transport } = this.options;
    try {
      if (account.revokeUrl)
        await transport(account.revokeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            token: vault.get('mcp-refresh-' + id) || vault.get('mcp-account-' + id) || '',
            client_id: account.clientId || '',
          }),
          signal: AbortSignal.timeout(5000),
        });
    } catch {
      /* Local sign-out always completes even if remote revocation is unavailable. */
    } finally {
      vault.remove('mcp-account-' + id);
      vault.remove('mcp-refresh-' + id);
    }
  }
}
