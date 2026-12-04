import { compactHistory } from './compaction';
import { memoryContext, modelContent } from './model-context';
import { PublicError } from './public-error';
import { customProviderFetch } from './network-policy';
import type { Core } from './core';
import { uid } from './core';
import type { Runtime } from './runtime';
import type { Secrets } from './secrets';
import type { Agent, Delivery, Provider } from '../shared/types';
export function registerProviders(
  core: Core,
  secrets: Secrets,
  runtime: Runtime,
  options: { openRouterKey?: string; openRouterModel?: string } = {
    openRouterKey: process.env.OPENROUTER_API_KEY,
    openRouterModel: process.env.OPENROUTER_MODEL,
  },
) {
  const openRouterKey = options.openRouterKey?.trim();
  const configuredModel = options.openRouterModel?.trim() || 'openrouter/auto';
  if (!/^[a-zA-Z0-9_./:-]{1,120}$/.test(configuredModel))
    throw new PublicError('Invalid OPENROUTER_MODEL');
  const assigned = core
    .snapshot()
    .agents.filter((a) => a.provider === 'openrouter-env')
    .map((a) => a.model);
  core.store.put('providers', {
    id: 'openrouter-env',
    name: 'OpenRouter',
    kind: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: [...new Set([configuredModel, ...assigned])],
    enabled: !!openRouterKey,
    hasKey: !!openRouterKey,
    environmentManaged: true,
  } satisfies Provider);
  // Never silently replace an assigned live provider with the offline demo.
  runtime.resolveAgent = undefined;
  const keyFor = (p: Provider) =>
    p.id === 'openrouter-env' ? openRouterKey : secrets.get('provider-' + p.id);

  core.handlers.set('provider.save', (input) => {
    const existing = input.id ? core.require<Provider>('providers', input.id) : undefined;
    if (existing?.environmentManaged)
      throw new PublicError(
        'OpenRouter is managed by the local .env file. Restart after changing it.',
      );
    if (existing?.kind === 'cli')
      throw new PublicError('Edit command providers through the command manager');
    if (existing?.kind === 'demo') throw new PublicError('The demo provider cannot be changed');
    if (
      existing &&
      core
        .snapshot()
        .agents.some(
          (a) => a.provider === existing.id && (!input.enabled || !input.models.includes(a.model)),
        )
    )
      throw new PublicError('Move assigned agents to another provider or keep their models first');
    const id = existing?.id || uid('provider');
    const { apiKey, ...fields } = input;
    const row: Provider = {
      ...fields,
      id,
      kind: 'openai',
      baseUrl: input.baseUrl.replace(/\/+$/, ''),
      hasKey: apiKey === undefined ? existing?.hasKey || false : !!apiKey,
    };
    core.store.transaction(() => {
      if (apiKey !== undefined) {
        if (apiKey) secrets.set('provider-' + id, apiKey);
        else secrets.remove('provider-' + id);
      }
      core.store.put('providers', row);
    });
    return row;
  });
  core.handlers.set('provider.delete', ({ id }) => {
    if (id === 'openrouter-env')
      throw new PublicError('OpenRouter is managed by the local .env file.');
    if (id === 'demo') throw new PublicError('The offline demo provider is built in');
    if (core.snapshot().agents.some((a) => a.provider === id))
      throw new PublicError('This provider is assigned to an agent');
    core.store.transaction(() => {
      core.store.remove('providers', id);
      secrets.remove('provider-' + id);
      secrets.remove('runner-' + id);
      secrets.remove('pool-' + id);
      core.store.remove('runners', id);
      core.store.remove('providerPools', id);
    });
    return { ok: true };
  });
  core.handlers.set('provider.probe', async ({ id }) => {
    const p = core.require<Provider>('providers', id);
    if (p.kind === 'demo') return { models: p.models };
    if (p.environmentManaged && !openRouterKey)
      throw new PublicError(
        'OpenRouter key is missing. Add OPENROUTER_API_KEY to the private .env file and restart. Offline demo is available.',
      );
    try {
      const response = await (p.environmentManaged ? fetch : customProviderFetch)(
        p.baseUrl + '/models',
        {
          headers: auth(keyFor(p)),
          signal: AbortSignal.timeout(8000),
          redirect: 'error',
        },
      );
      if (!response.ok) throw new PublicError('Provider returned HTTP ' + response.status);
      const data = await boundedJson(response);
      const models = (data.data || [])
        .map((m: any) => m.id)
        .filter((m: any) => typeof m === 'string')
        .slice(0, 100);
      return { models };
    } catch {
      throw new PublicError(
        'Could not reach provider. Check the base URL, key, and network access.',
      );
    }
  });
  core.handlers.set('provider.accounts', ({ id, keys }) => {
    const p = core.require<Provider>('providers', id);
    if (p.environmentManaged || p.kind !== 'openai')
      throw new PublicError(
        'Account pool requires a custom endpoint; environment-managed credentials stay unchanged',
      );
    secrets.set('pool-' + id, JSON.stringify(keys));
    core.store.put('providerPools', { id, count: keys.length, next: 0 });
    return { count: keys.length };
  });
  core.handlers.set('provider.backups', ({ agentId, models }) => {
    core.require('agents', agentId);
    for (const m of models) {
      const p = core.require<Provider>('providers', m.provider);
      if (!p.enabled || !p.models.includes(m.model) || p.kind !== 'openai')
        throw new PublicError('Choose an enabled compatible backup model');
    }
    return core.store.put('backupModels', { id: agentId, models });
  });
  core.handlers.set('provider.discover', async () => {
    if (process.env.AGENTDESK_ALLOW_LOCAL_PROVIDERS !== '1')
      throw new PublicError('Host must opt in with AGENTDESK_ALLOW_LOCAL_PROVIDERS=1');
    const found = [];
    for (const service of [
      { name: 'Ollama', port: 11434, path: '/api/tags' },
      { name: 'LM Studio', port: 1234, path: '/v1/models' },
    ]) {
      try {
        const r = await fetch(`http://127.0.0.1:${service.port}${service.path}`, {
          signal: AbortSignal.timeout(1500),
          redirect: 'error',
        });
        if (!r.ok) continue;
        const data = await boundedJson(r);
        found.push({
          name: service.name,
          baseUrl: `http://127.0.0.1:${service.port}/v1`,
          models: (data.models || data.data || [])
            .map((m: any) => m.name || m.id)
            .filter((m: any) => typeof m === 'string')
            .slice(0, 100),
        });
      } catch {}
    }
    return { found };
  });
  runtime.external = async (a, d, delta, signal) => {
    const candidates = [
      { provider: a.provider, model: a.model },
      ...(core.store.get<any>('backupModels', a.id)?.models || []),
    ];
    let attempt = 0;
    for (const candidate of candidates) {
      const p = core.require<Provider>('providers', candidate.provider);
      const keys: string[] = p.environmentManaged
        ? []
        : JSON.parse(secrets.get('pool-' + p.id) || '[]');
      const state = core.store.get<any>('providerPools', p.id) || {
        id: p.id,
        next: 0,
        count: keys.length,
      };
      for (let i = 0; i < Math.max(1, keys.length); i++) {
        const key = keys.length ? keys[state.next++ % keys.length] : keyFor(p);
        if (keys.length) core.store.put('providerPools', state);
        let emitted = false;
        if (attempt++)
          delta(`\n[Failover: retrying ${p.name} / ${candidate.model}, account slot ${i + 1}]\n`);
        try {
          await openAIStream(
            core,
            secrets,
            { ...a, ...candidate },
            d,
            (t) => {
              emitted = true;
              delta(t);
            },
            signal,
            key,
          );
          if (core.store.db.prepare('SELECT id FROM deliveries WHERE id=?').get(d.id))
            core.delivery({ ...core.getDelivery(d.id), provider: p.id, model: candidate.model });
          return;
        } catch (e) {
          if (
            signal.aborted ||
            emitted ||
            !/HTTP (429|5\d\d|401|403)|could not be reached/.test((e as Error).message)
          )
            throw e;
          if (candidate === candidates.at(-1) && i === Math.max(1, keys.length) - 1) throw e;
        }
      }
    }
  };
}
const auth = (key?: string) => ({
  'Content-Type': 'application/json',
  ...(key ? { Authorization: `Bearer ${key}` } : {}),
});
async function boundedJson(response: Response) {
  const text = await boundedText(response, 1000000);
  return JSON.parse(text);
}
async function boundedText(response: Response, limit: number) {
  const reader = response.body?.getReader();
  if (!reader) throw new PublicError('Empty response');
  let chunks = '',
    size = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) throw new PublicError('Provider response too large');
      chunks += decoder.decode(value, { stream: true });
    }
    return chunks;
  } finally {
    await reader.cancel();
  }
}
export async function openAIStream(
  core: Core,
  secrets: Secrets,
  a: Agent,
  d: Delivery,
  delta: (text: string) => void,
  signal: AbortSignal,
  apiKey?: string,
) {
  const provider = core.require<Provider>('providers', a.provider);
  if (provider.id === 'openrouter-env' && !apiKey)
    throw new PublicError(
      'OpenRouter key is missing. Add OPENROUTER_API_KEY to your private local .env file and restart. Choose Offline demo explicitly to work without a key.',
    );
  if (!provider.enabled) throw new PublicError('Provider is disabled');
  const rawHistory = core
    .snapshot()
    .messages.filter(
      (m) =>
        m.conversationId === d.conversationId &&
        m.status === 'complete' &&
        (m.role === 'assistant' || m.id === d.id || m.createdAt < d.createdAt),
    )
    .filter((m) => !m.deletedAt);

  const memories = memoryContext(core, a.id, d.text);
  const skills = core
    .snapshot()
    .skills.filter((s) => s.enabled && s.agentIds.includes(a.id))
    .map((s) => `Skill: ${s.name}\n${s.content}`)
    .join('\n\n')
    .slice(0, 32000);
  const system = [
    core.store.get<any>('settings', 'preferences')?.sharedInstructions || '',
    a.instructions,
    a.compactReplies ? 'Keep replies concise.' : '',
    a.replyFormat === 'json' ? 'Reply with valid JSON.' : '',
    d.steering ? `Steering for this turn:\n${d.steering}` : '',
    memories ? `Saved workspace context:\n${memories}` : '',
    skills,
  ]
    .filter(Boolean)
    .join('\n\n');
  const history = compactHistory(
    core,
    d.conversationId,
    rawHistory,
    Math.max(512, (a.contextWindow || 16000) - Math.ceil(system.length / 4) - 2048),
  );
  const recordUsage = (data: any) => {
    const usage = data?.usage;
    if (!usage || !core.store.db.prepare('SELECT id FROM deliveries WHERE id=?').get(d.id)) return;
    const finite = (n: unknown) =>
      typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : undefined;
    const previous = core.getDelivery(d.id);
    core.delivery({
      ...previous,
      usage: {
        currency: 'USD',
        promptTokens: finite(usage.prompt_tokens) ?? previous.usage?.promptTokens,
        completionTokens: finite(usage.completion_tokens) ?? previous.usage?.completionTokens,
        cost: finite(usage.cost) ?? previous.usage?.cost,
      },
    });
  };
  let response: Response;
  try {
    response = await (provider.environmentManaged ? fetch : customProviderFetch)(
      provider.baseUrl + '/chat/completions',
      {
        method: 'POST',
        headers: auth(apiKey ?? secrets.get('provider-' + provider.id)),
        body: JSON.stringify({
          model: a.model,
          messages: [
            ...(system ? [{ role: 'system', content: system }] : []),
            ...history.map((m) => ({ role: m.role, content: modelContent(m) })),
            ...(!history.some((m) => m.id === d.id)
              ? [
                  {
                    role: 'user',
                    content: modelContent({
                      text: d.text,
                      attachments: core.store.db
                        .prepare('SELECT data FROM messages WHERE id=?')
                        .get(d.id)
                        ? core.getMessage(d.id).attachments
                        : [],
                    }),
                  },
                ]
              : []),
          ],
          stream: true,
          stream_options: { include_usage: true },
          max_tokens: 2048,
        }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(120000)]),
        redirect: 'error',
      },
    );
  } catch {
    throw new PublicError('Provider could not be reached. Check endpoint and network access.');
  }
  if (!response.ok)
    throw new PublicError(
      `Provider returned HTTP ${response.status}. Check its key and model availability.`,
    );
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const data = await boundedJson(response);
    recordUsage(data);
    const text = data.choices?.[0]?.message?.content;
    if (typeof text !== 'string') throw new PublicError('Invalid provider response');
    delta(text);
    return;
  }
  const reader = response.body?.getReader();
  if (!reader) throw new PublicError('Empty provider stream');
  const decoder = new TextDecoder();
  let buffer = '',
    size = 0,
    finished = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 4000000) throw new PublicError('Provider output limit exceeded');
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') {
          finished = true;
          return;
        }
        if (!data) continue;
        let event;
        try {
          event = JSON.parse(data);
        } catch {
          throw new PublicError('Malformed provider stream');
        }
        recordUsage(event);
        if (event.error) throw new PublicError('Provider reported an error');
        const chunk = event.choices?.[0];
        if (typeof chunk?.delta?.content === 'string') delta(chunk.delta.content);
        if (chunk?.finish_reason) finished = true;
      }
    }
    if (!finished) throw new PublicError('Provider stream ended before completion');
  } finally {
    await reader.cancel();
  }
}
