import { createEffect, createSignal, on, onMount, onCleanup, For, Show } from 'solid-js';
import { command, snapshot } from '../api';
import { t as tr, label, language } from '../i18n';
import { Field, Empty } from './UI';
import Icon from './Icon';

type ConnectionKind = 'http' | 'command';
type CatalogEntry = {
  id: string;
  name: string;
  description: string;
  group: string;
  state: 'unavailable' | 'connected' | 'needs credentials';
  kind?: ConnectionKind;
};
type Connection = {
  id: string;
  name: string;
  kind: ConnectionKind;
  endpoint: string;
  command: string;
  args: string[];
  agentIds: string[];
  enabled: boolean;
  hasCredential: boolean;
};
type ConnectionData = { catalog: CatalogEntry[]; connections: Connection[] };
export function Connections(
  props: {
    query?: string;
    category?: string;
    onCategoryChange?: (category: string) => void;
    customRequest?: number;
  } = {},
) {
  const [data, setData] = createSignal<ConnectionData>({ catalog: [], connections: [] });
  const [loading, setLoading] = createSignal(false),
    [loadError, setLoadError] = createSignal(''),
    [error, setError] = createSignal(''),
    [busy, setBusy] = createSignal(false),
    [localCategory, setLocalCategory] = createSignal('All');
  const [name, setName] = createSignal(''),
    [kind, setKind] = createSignal<ConnectionKind>('http'),
    [endpoint, setEndpoint] = createSignal(''),
    [args, setArgs] = createSignal('[]'),
    [agent, setAgent] = createSignal(''),
    [credential, setCredential] = createSignal(''),
    [input, setInput] = createSignal(''),
    [result, setResult] = createSignal('');
  let nameField: HTMLInputElement | undefined,
    endpointField: HTMLInputElement | undefined,
    alive = true,
    request = 0;
  onCleanup(() => {
    alive = false;
    request++;
  });
  const message = (reason: unknown) => (reason instanceof Error ? reason.message : String(reason));
  async function load() {
    const current = ++request;
    setLoading(true);
    setLoadError('');
    try {
      const next = await command<ConnectionData>('connection.list');
      if (alive && current === request) setData(next);
    } catch (reason) {
      if (alive && current === request) setLoadError(message(reason));
    } finally {
      if (alive && current === request) setLoading(false);
    }
  }
  onMount(() => void load());
  createEffect(
    on(
      () => props.customRequest,
      (value) => {
        if (value) {
          nameField?.scrollIntoView({ block: 'center' });
          nameField?.focus();
        }
      },
    ),
  );
  const category = () => props.category ?? localCategory();
  const selectCategory = (value: string) => {
    setLocalCategory(value);
    props.onCategoryChange?.(value);
  };
  const matches = () => {
    const query = props.query?.trim().toLocaleLowerCase(language()) || '';
    return data().catalog.filter((entry) =>
      `${label(entry.name)} ${label(entry.description)} ${label(entry.group)}`
        .toLocaleLowerCase(language())
        .includes(query),
    );
  };
  const groups = () =>
    [...new Set(matches().map((entry) => entry.group))].filter(
      (group) => category() === 'All' || group === category(),
    );
  async function mutate(name: string, input: unknown) {
    if (busy()) return;
    setBusy(true);
    setError('');
    try {
      const output = await command<{ text?: string }>(name, input);
      if (alive) {
        if (output.text !== undefined) setResult(output.text);
        await load();
      }
    } catch (reason) {
      if (alive) setError(message(reason));
    } finally {
      if (alive) setBusy(false);
    }
  }
  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (busy()) return;
    setBusy(true);
    setError('');
    try {
      let argv: unknown;
      try {
        argv = JSON.parse(args());
      } catch {
        throw new Error(tr('m4e4da2cad183'));
      }
      await command('connection.save', {
        name: name(),
        kind: kind(),
        endpoint: kind() === 'http' ? endpoint() : '',
        command: kind() === 'command' ? endpoint() : '',
        args: argv,
        credential: credential(),
        agentIds: [agent()],
      });
      if (alive) {
        setCredential('');
        setName('');
        await load();
      }
    } catch (reason) {
      if (alive) setError(message(reason));
    } finally {
      if (alive) setBusy(false);
    }
  }
  return (
    <section class="depth-page marketplace-connections" aria-busy={loading()}>
      <h2>{tr('m59de68ea4fcd')}</h2>
      <div class="market-category-toolbar">
        <button disabled={category() === 'All'} onClick={() => selectCategory('All')}>
          {tr('r16MarketAllCategories')}
        </button>
        <Show when={category() === 'All'}>
          <span class="soon-reason">{tr('soonAllShown')}</span>
        </Show>
        <Show when={loading()}>
          <p role="status">{tr('r16MarketLoading')}</p>
        </Show>
      </div>
      <Show when={loadError()}>
        <p role="alert">{loadError()}</p>
        <button disabled={loading()} onClick={() => void load()}>
          {tr('r16MarketRetry')}
        </button>
      </Show>
      <Show when={!loading() && !loadError() && !groups().length}>
        <Empty
          icon="search"
          title={tr('r16MarketNoMatches')}
          description={tr('r16MarketResetHelp')}
        />
      </Show>
      <For each={groups()}>
        {(group) => (
          <section class="connector-group" aria-label={label(group)}>
            <header class="section-heading">
              <h3>
                {label(group)}{' '}
                <span>({matches().filter((entry) => entry.group === group).length})</span>
              </h3>
              <Show when={category() === 'All'}>
                <button
                  aria-label={tr('r16MarketSeeCategory', { name: label(group) })}
                  onClick={() => selectCategory(group)}
                >
                  {tr('r16MarketSeeAll')}
                </button>
              </Show>
            </header>
            <div class="connector-grid">
              <For each={matches().filter((entry) => entry.group === group)}>
                {(entry) => (
                  <article class="connector-card" data-connector={entry.id}>
                    <span class="connector-icon" aria-hidden="true">
                      <Icon name="link" />
                    </span>
                    <h4>{label(entry.name)}</h4>
                    <p>{label(entry.description)}</p>
                    <small classList={{ 'soon-reason': entry.state === 'unavailable' }}>
                      {entry.state === 'unavailable'
                        ? tr('r13ExternalDisabled')
                        : label(entry.state)}
                    </small>
                    <button
                      disabled={entry.state === 'unavailable' || busy()}
                      title={entry.state === 'unavailable' ? tr('r13ExternalDisabled') : undefined}
                      onClick={() => {
                        if (!entry.kind) return;
                        setKind(entry.kind);
                        setName(entry.name);
                        setError('');
                        endpointField?.scrollIntoView({ block: 'center' });
                        endpointField?.focus();
                      }}
                    >
                      {tr(entry.state === 'unavailable' ? 'r13Connect' : 'r13Configure')}{' '}
                      {label(entry.name)}
                    </button>
                  </article>
                )}
              </For>
            </div>
          </section>
        )}
      </For>
      <h3>{tr('r16MarketCustomConnection')}</h3>
      <form class="form-stack" onSubmit={(event) => void save(event)} aria-busy={busy()}>
        <Field label={tr('m686d4d5d8ecd')}>
          <input
            ref={nameField}
            disabled={busy()}
            required
            value={name()}
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </Field>
        <Field label={tr('m678c1ee00b0a')}>
          <select
            disabled={busy()}
            value={kind()}
            onChange={(event) => setKind(event.currentTarget.value as ConnectionKind)}
          >
            <option value="http">{tr('mfbce99acc7b1')}</option>
            <option value="command">{tr('m7a569ff1cf95')}</option>
          </select>
        </Field>
        <Field label={tr('m44f9434381cd')}>
          <input
            ref={endpointField}
            disabled={busy()}
            required
            value={endpoint()}
            onInput={(event) => setEndpoint(event.currentTarget.value)}
          />
        </Field>
        <Field label={tr('m9dd7c262b15e')}>
          <textarea
            disabled={busy()}
            value={args()}
            onInput={(event) => setArgs(event.currentTarget.value)}
          />
        </Field>
        <Field label={tr('m0b241fd0aada')}>
          <input
            type="password"
            disabled={busy()}
            autocomplete="new-password"
            value={credential()}
            onInput={(event) => setCredential(event.currentTarget.value)}
          />
        </Field>
        <Field label={tr('m32ffaff5930e')}>
          <select
            disabled={busy()}
            required
            value={agent()}
            onChange={(event) => setAgent(event.currentTarget.value)}
          >
            <option value="" selected={!agent()}>
              {tr('mf7c0bf69c3cf')}
            </option>
            <For each={snapshot()?.agents}>
              {(row) => (
                <option value={row.id} selected={agent() === row.id}>
                  {row.name}
                </option>
              )}
            </For>
          </select>
        </Field>
        <button disabled={busy()}>{tr('mb03728551949')}</button>
      </form>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
      <Field label={tr('mf44e72899927')}>
        <textarea value={input()} onInput={(event) => setInput(event.currentTarget.value)} />
      </Field>
      <For each={data().connections}>
        {(connection) => (
          <article class="setting-row">
            <span>
              {connection.name}
              <small>
                {connection.enabled ? tr('m4ed2dabec448') : tr('m75081b593d15')} ·{' '}
                {connection.hasCredential ? tr('m3340c74d069b') : tr('ma69bff84751c')}
              </small>
            </span>
            <button
              disabled={busy() || !connection.agentIds.length || !connection.enabled}
              onClick={() =>
                void mutate('connection.invoke', {
                  id: connection.id,
                  agentId: connection.agentIds[0],
                  input: input(),
                })
              }
            >
              {tr('ma50148555521')}
              {connection.name}
            </button>
            <button
              disabled={busy()}
              onClick={() =>
                void mutate('connection.save', { ...connection, enabled: !connection.enabled })
              }
            >
              {connection.enabled ? tr('mb7e3e4aa4257') : tr('m5342e09f2729')}
              {tr('m8d65db6e0082')}
              {connection.name}
            </button>
            <button
              disabled={busy()}
              onClick={() => void mutate('connection.delete', { id: connection.id })}
            >
              {tr('m66e74c3cc052')}
              {connection.name}
            </button>
          </article>
        )}
      </For>
      <pre class="mail-plain">{result()}</pre>
    </section>
  );
}
