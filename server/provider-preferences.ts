import type { Core } from './core';
import { uid } from './core';
import type { Secrets } from './secrets';
import type { Agent, Provider } from '../shared/types';
import { customProviderFetch } from './network-policy';
import { PublicError } from './public-error';

export type KeyAccount = { id: string; providerId: string; name: string; models: string[] };
export type ContextPolicy = { id: string; mode: 'size' | 'model'; tokens?: number };
export function contextPolicy(core: Core, agent: Agent): ContextPolicy & { tokens: number } {
  const policy = core.store.get<ContextPolicy>('providerContexts', agent.provider);
  return {
    id: agent.provider,
    mode: policy?.mode ?? 'size',
    tokens: policy?.tokens ?? agent.contextWindow ?? 16000,
  };
}
export function selectedAccount(core: Core, agent: Agent) {
  const selection = core.store.get<{ id: string; providerId: string; accountId: string }>(
    'agentAccounts',
    agent.id,
  );
  if (selection?.providerId !== agent.provider) return;
  const account = core.require<KeyAccount>('providerAccounts', selection.accountId);
  if (account.providerId !== agent.provider || !account.models.includes(agent.model))
    throw new PublicError('The selected account does not expose this model');
  return account;
}

/** No keys or raw endpoint responses leave this service. Discovery validates before writes. */
export function registerProviderPreferences(core: Core, secrets: Secrets) {
  const editable = (id: string) => {
    const provider = core.require<Provider>('providers', id);
    if (provider.kind !== 'openai' || provider.environmentManaged)
      throw new PublicError('API-key accounts require a custom HTTP provider');
    return provider;
  };
  const discover = async (provider: Provider, key: string) => {
    try {
      const response = await customProviderFetch(provider.baseUrl + '/models', {
        headers: { Authorization: 'Bearer ' + key },
        signal: AbortSignal.timeout(8000),
        redirect: 'error',
      });
      if (!response.ok) throw new Error('Refused');
      // Bound even chunked or dishonest responses; do not persist any raw provider text.
      let text = '';
      if (!response.body) throw new Error('Empty response');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let bytes = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          bytes += value.length;
          if (bytes > 1000000) throw new Error('Too large');
          text += decoder.decode(value, { stream: true });
        }
        text += decoder.decode();
      } finally {
        await reader.cancel().catch(() => {});
      }
      const data = JSON.parse(text);
      const models = [
        ...new Set<string>(
          (Array.isArray(data.data) ? data.data : [])
            .map((m: any) => m.id)
            .filter(
              (id: unknown) => typeof id === 'string' && /^[a-zA-Z0-9_./:-]{1,120}$/.test(id),
            ),
        ),
      ].slice(0, 100);
      if (!models.length) throw new Error('No models');
      return models;
    } catch {
      throw new PublicError(
        'Key validation failed: the endpoint refused the key, was unreachable, or exposed no supported models. Nothing saved.',
      );
    }
  };
  const add = async (id: string, keys: string[]) => {
    const provider = editable(id);
    if (
      core.store.all<KeyAccount>('providerAccounts').filter((a) => a.providerId === id).length +
        keys.length >
      10
    )
      throw new PublicError('At most ten key accounts per provider');
    const discovered = await Promise.all(keys.map((key) => discover(provider, key)));
    return core.store.transaction(() => {
      // Recheck both identity and capacity after the asynchronous validation boundary.
      const current = editable(id);
      if (current.baseUrl !== provider.baseUrl)
        throw new PublicError('Provider changed; validate again');
      const existing = core.store
        .all<KeyAccount>('providerAccounts')
        .filter((a) => a.providerId === id);
      if (existing.length + keys.length > 10)
        throw new PublicError('At most ten key accounts per provider');
      const mergedModels = [...new Set([...current.models, ...discovered.flat()])];
      if (mergedModels.length > 2000) throw new PublicError('Provider model catalog limit reached');
      const counter = core.store.get<{ id: string; next: number }>(
        'providerAccountSequence',
        id,
      ) || { id, next: 1 };
      const accounts = keys.map((key, index) => {
        const account: KeyAccount = {
          id: uid('account'),
          providerId: id,
          name: `API key account ${counter.next++}`,
          models: discovered[index],
        };
        secrets.set('account-' + account.id, key);
        core.store.put('providerAccounts', account);
        return account;
      });
      core.store.put('providerAccountSequence', counter);
      core.store.put('providers', {
        ...current,
        models: mergedModels,
      });
      return { accounts, count: accounts.length };
    });
  };
  core.handlers.set('provider.modelUse', ({ id, model, enabled }) => {
    const provider = core.require<Provider>('providers', id);
    if (!provider.models.includes(model))
      throw new PublicError('Model is not in the saved provider catalog');
    const defaults = core.store.get<any>('settings', 'preferences');
    if (
      !enabled &&
      ((defaults?.defaultProvider === id && defaults.defaultModel === model) ||
        core
          .snapshot()
          .agents.some(
            (a) =>
              (a.provider === id && a.model === model) ||
              (a.pendingProvider === id && (a.pendingModel ?? a.model) === model),
          ) ||
        core.store
          .all<any>('backupModels')
          .some((row) => row.models.some((m: any) => m.provider === id && m.model === model)))
    )
      throw new PublicError(
        'Move current, pending, default and backup assignments before disabling this model',
      );
    return core.store.put('providers', {
      ...provider,
      disabledModels: enabled
        ? (provider.disabledModels || []).filter((m) => m !== model)
        : [...new Set([...(provider.disabledModels || []), model])],
    });
  });
  core.handlers.set('provider.accountAdd', ({ id, apiKey }) => add(id, [apiKey]));
  const poolUpdates = new Map<string, number>();
  // The legacy rotating pool is independent of individually assigned accounts.
  // Validate all replacements before changing the active pool; empty clears it.
  core.handlers.set('provider.accounts', async ({ id, keys }) => {
    const provider = editable(id);
    const update = (poolUpdates.get(id) ?? 0) + 1;
    poolUpdates.set(id, update);
    await Promise.all(keys.map((key: string) => discover(provider, key)));
    if (poolUpdates.get(id) !== update)
      throw new PublicError('Pool update superseded; validate again');
    const current = editable(id);
    if (current.baseUrl !== provider.baseUrl)
      throw new PublicError('Provider changed; validate again');
    return core.store.transaction(() => {
      secrets.set('pool-' + id, JSON.stringify(keys));
      core.store.put('providerPools', { id, count: keys.length, next: 0 });
      return { count: keys.length };
    });
  });
  core.handlers.set('provider.preferences', ({ id }) => {
    core.require('providers', id);
    return {
      accounts: core.store.all<KeyAccount>('providerAccounts').filter((a) => a.providerId === id),
      assignments: core.store
        .all<{ providerId: string }>('agentAccounts')
        .filter((a) => a.providerId === id),
      context: core.store.get<ContextPolicy>('providerContexts', id) || {
        id,
        mode: 'size',
      },
    };
  });
  core.handlers.set('provider.accountAssign', async ({ agentId, accountId, model }) => {
    const agent = core.require<Agent>('agents', agentId);
    if (agent.status === 'working')
      throw new PublicError('Wait for this agent to finish before changing accounts');
    const account = core.require<KeyAccount>('providerAccounts', accountId);
    if (account.providerId !== agent.provider || !account.models.includes(model))
      throw new PublicError('Choose a model exposed by an account of this agent’s provider');
    core.validateProvider(agent.provider, model);
    return core.store.transaction(() => {
      core.store.put('agents', { ...agent, model, updatedAt: Date.now() });
      return core.store.put('agentAccounts', {
        id: agentId,
        providerId: agent.provider,
        accountId,
      });
    });
  });
  core.handlers.set('provider.context', ({ id, mode, tokens }) => {
    core.require('providers', id);
    const prior = core.store.get<ContextPolicy>('providerContexts', id);
    return core.store.put('providerContexts', {
      id,
      mode,
      tokens: tokens ?? prior?.tokens,
    });
  });
}
