import { t as tr } from '../i18n';
import { createResource, createSignal, For, Show } from 'solid-js';
import { command, snapshot, setSnapshot } from '../api';
import type { Snapshot } from '../../shared/types';
import type { KeyAccount, ContextPolicy } from '../../server/provider-preferences';

export default function ProviderPreferences(props: { id: string; allowKeys: boolean }) {
  const [loadError, setLoadError] = createSignal(false);
  const [state, { refetch }] = createResource(
    () => props.id,
    async (id) => {
      setLoadError(false);
      try {
        return await command<{
          accounts: KeyAccount[];
          assignments: { id: string; accountId: string }[];
          context: ContextPolicy;
        }>('provider.preferences', { id });
      } catch {
        setLoadError(true);
        return undefined;
      }
    },
  );
  const [key, setKey] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');
  const [refreshNeeded, setRefreshNeeded] = createSignal(false);
  const synchronize = async () => {
    if (!(await refetch())) throw new Error('Could not reload saved preferences.');
    setSnapshot(await command<Snapshot>('workspace.snapshot'));
    setRefreshNeeded(false);
  };
  const save = async (name: string, input: unknown) => {
    if (busy() || refreshNeeded()) return false;
    setBusy(true);
    setError('');
    let committed = false;
    try {
      await command(name, input);
      committed = true;
      await synchronize();
    } catch (e) {
      setRefreshNeeded(committed);
      const message = e instanceof Error ? e.message : String(e);
      setError(
        committed ? 'Saved. Refresh the view without submitting again: ' + message : message,
      );
    } finally {
      setBusy(false);
    }
    return committed;
  };
  return (
    <section class="settings-group">
      <h3>{tr('m5bd6085aa23f')}</h3>
      <Show when={loadError()}>
        <p role="alert">{tr('mff0375ba2718')}</p>
        <button onClick={() => void refetch()}>{tr('m237f54ef616d')}</button>
      </Show>
      <Show when={state()}>
        {(data) => (
          <>
            <label>
              {tr('ma8d279895bc4')}
              <select
                disabled={busy() || refreshNeeded()}
                value={data().context.mode}
                onChange={(e) =>
                  void save('provider.context', { id: props.id, mode: e.currentTarget.value })
                }
              >
                <option value="size">{tr('mdc1928aeac43')}</option>
                <option value="model">{tr('m679232449ecf')}</option>
              </select>
            </label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const field = e.currentTarget.elements.namedItem('tokens') as HTMLInputElement;
                void save('provider.context', {
                  id: props.id,
                  mode: 'size',
                  tokens: field.valueAsNumber,
                });
              }}
            >
              <label>
                {tr('m73af9dbd3abc')}
                <input
                  name="tokens"
                  type="number"
                  required
                  min="4096"
                  max="1000000"
                  step="1"
                  value={data().context.tokens ?? ''}
                  placeholder="Per-agent window"
                  disabled={busy() || refreshNeeded() || data().context.mode === 'model'}
                />
              </label>
              <button disabled={busy() || refreshNeeded() || data().context.mode === 'model'}>
                {tr('m1bb9f16cabe8')}
              </button>
            </form>
            <p>{tr('mf6feb331217c')}</p>
            <Show when={props.allowKeys}>
              <h3>{tr('m0e396b01d122')}</h3>
              <For each={data().accounts}>
                {(account) => (
                  <article>
                    <strong>{account.name}</strong>
                    <p>{account.models.join(', ')}</p>
                  </article>
                )}
              </For>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await save('provider.accountAdd', { id: props.id, apiKey: key() }))
                    setKey('');
                }}
              >
                <label>
                  {tr('mf8d351d4289f')}
                  <input
                    type="password"
                    autocomplete="off"
                    required
                    maxlength="4000"
                    value={key()}
                    disabled={busy() || refreshNeeded()}
                    onInput={(e) => setKey(e.currentTarget.value)}
                  />
                </label>
                <button disabled={busy() || refreshNeeded() || !key().trim()}>
                  {tr('mbf4a8eba90cf')}
                </button>
              </form>
              <p>{tr('mb8f1dc6f7a65')}</p>
              <For each={snapshot()?.agents.filter((a) => a.provider === props.id)}>
                {(agent) => (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const choice = (
                        e.currentTarget.elements.namedItem('accountModel') as HTMLSelectElement
                      ).value;
                      const [accountId, model] = JSON.parse(choice);
                      void save('provider.accountAssign', { agentId: agent.id, accountId, model });
                    }}
                  >
                    <label>
                      {agent.name}
                      {tr('mb1f3134780f5')}
                      <select
                        name="accountModel"
                        required
                        disabled={busy() || refreshNeeded() || agent.status === 'working'}
                      >
                        <option value="">{tr('m60001968b88c')}</option>
                        <For each={data().accounts}>
                          {(a) => (
                            <For
                              each={a.models.filter((m) => {
                                const p = snapshot()?.providers.find((p) => p.id === props.id);
                                return p?.models.includes(m) && !p.disabledModels?.includes(m);
                              })}
                            >
                              {(m) => (
                                <option
                                  value={JSON.stringify([a.id, m])}
                                  selected={
                                    data().assignments.some(
                                      (s) => s.id === agent.id && s.accountId === a.id,
                                    ) && agent.model === m
                                  }
                                >
                                  {a.name} · {m}
                                </option>
                              )}
                            </For>
                          )}
                        </For>
                      </select>
                    </label>
                    <button
                      disabled={
                        busy() ||
                        refreshNeeded() ||
                        agent.status === 'working' ||
                        !data().accounts.length
                      }
                    >
                      {tr('ma880f52ec2a8')}
                    </button>
                  </form>
                )}
              </For>
            </Show>
          </>
        )}
      </Show>
      <Show when={refreshNeeded()}>
        <button
          disabled={busy()}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              await synchronize();
            } catch (e) {
              setError('Saved. ' + (e instanceof Error ? e.message : String(e)));
            } finally {
              setBusy(false);
            }
          }}
        >
          {tr('r17RefreshSavedPreferences')}
        </button>
      </Show>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
    </section>
  );
}
