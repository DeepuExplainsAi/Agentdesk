import { t as tr, label } from '../i18n';
import { createSignal, For, Show } from 'solid-js';
import { snapshot, command, setSnapshot, notify } from '../api';
import type { Snapshot } from '../../shared/types';
export default function LocalPreferences(props: { name: string }) {
  const current = () => snapshot()?.settings;
  const [style, setStyle] = createSignal(String(current()?.responseStyle || 'live'));
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');
  const [shared, setShared] = createSignal(String(current()?.sharedInstructions || ''));
  const [instructions, setInstructions] = createSignal(
    String(current()?.defaultInstructions || ''),
  );
  const [provider, setProvider] = createSignal(String(current()?.defaultProvider || ''));
  const [timezone, setTimezone] = createSignal(String(current()?.defaultTimezone || 'UTC'));
  const [threads, setThreads] = createSignal(Number(current()?.threadsAtSameTime || 4));
  const [parallel, setParallel] = createSignal(Number(current()?.parallelThreadsPerAgent || 16));
  const [limit, setLimit] = createSignal(
    Number(current()?.agentLimit || Math.max(100, snapshot()?.agents.length || 0)),
  );
  const [plan, setPlan] = createSignal(!!current()?.defaultPreviewTasks);
  const [steer, setSteer] = createSignal(current()?.defaultBusyMode === 'steer');
  const [model, setModel] = createSignal(String(current()?.defaultModel || ''));
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy()) return;
        setBusy(true);
        setError('');
        try {
          await command(
            'settings.update',
            props.name === 'Personality'
              ? { sharedInstructions: shared(), responseStyle: style() }
              : {
                  defaultTimezone: timezone(),
                  threadsAtSameTime: threads(),
                  parallelThreadsPerAgent: parallel(),
                  agentLimit: limit(),
                  defaultPreviewTasks: plan(),
                  defaultBusyMode: steer() ? 'steer' : 'queue',
                  defaultInstructions: instructions(),
                  defaultProvider: provider(),
                  defaultModel: model(),
                },
          );
          setSnapshot(await command<Snapshot>('workspace.snapshot'));
          notify(tr('r16PreferencesSaved'));
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
      <fieldset class="provider-form-fields" disabled={busy()}>
        <h3 class="settings-section-label">
          {props.name === 'Personality' ? tr('m1ec4baa68605') : tr('md489c2d2ee19')}
        </h3>
        <div class={props.name === 'Personality' ? 'settings-group personality-group' : 'settings-group'}>
          <Show
            when={props.name === 'Personality'}
            fallback={
              <>
                <label>
                  {tr('mcf5461dc690f')}
                  <select
                    value={provider()}
                    onChange={(e) => {
                      setProvider(e.currentTarget.value);
                      setModel(
                        snapshot()?.providers.find((p) => p.id === e.currentTarget.value)
                          ?.models[0] || '',
                      );
                    }}
                  >
                    <option value="">{tr('m68f7c039418d')}</option>
                    <For each={snapshot()?.providers.filter((p) => p.enabled)}>
                      {(p) => (
                        <option value={p.id} selected={provider() === p.id}>
                          {p.name}
                        </option>
                      )}
                    </For>
                  </select>
                </label>
                <Show when={provider()}>
                  <label>
                    {tr('m3840d9d29421')}
                    <select value={model()} onChange={(e) => setModel(e.currentTarget.value)}>
                      <For each={snapshot()?.providers.find((p) => p.id === provider())?.models}>
                        {(m) => <option>{m}</option>}
                      </For>
                    </select>
                  </label>
                </Show>
                <label>
                  {tr('m1284c9129541')}
                  <textarea
                    rows="6"
                    maxlength="16000"
                    value={instructions()}
                    onInput={(e) => setInstructions(e.currentTarget.value)}
                  />
                </label>
                <label>
                  {tr('m43bbe4ec9434')}
                  <input
                    required
                    maxlength="100"
                    value={timezone()}
                    onInput={(e) => setTimezone(e.currentTarget.value)}
                  />
                </label>
                <label>
                  {tr('m6c3ed1e2e52f')}
                  <input
                    required
                    type="number"
                    min="1"
                    max="64"
                    value={threads()}
                    onInput={(e) => setThreads(e.currentTarget.valueAsNumber)}
                  />
                </label>
                <label>
                  {tr('m3ade7db0204f')}
                  <input
                    required
                    type="number"
                    min="1"
                    max="16"
                    value={parallel()}
                    onInput={(e) => setParallel(e.currentTarget.valueAsNumber)}
                  />
                </label>
                <label>
                  {tr('ma35c3d4e1715')}
                  {snapshot()?.agents.length || 0}
                  {tr('mafdbadc96a0a')}
                  <input
                    required
                    type="number"
                    min={Math.max(1, snapshot()?.agents.length || 0)}
                    max="10000"
                    value={limit()}
                    onInput={(e) => setLimit(e.currentTarget.valueAsNumber)}
                  />
                </label>
                <label class="check-row agent-check">
                  <input
                    type="checkbox"
                    checked={plan()}
                    onChange={(e) => setPlan(e.currentTarget.checked)}
                  />
                  {tr('mb0f9e9ed05d7')}
                </label>
                <label class="check-row agent-check">
                  <input
                    type="checkbox"
                    checked={steer()}
                    onChange={(e) => setSteer(e.currentTarget.checked)}
                  />
                  {tr('ma014a45efe91')}
                </label>
                <p>{tr('m6458fef16b99')}</p>
                <button type="button" disabled title={tr('mb05c585e46ca')}>
                  {tr('mfdb298256939')}
                </button>
                <p class="soon-reason">{tr('mb05c585e46ca')}</p>
                <button type="button" disabled title={tr('mb77c4161cb43')}>
                  {tr('md9b53d652a20')}
                </button>
                <p class="soon-reason">{tr('mb77c4161cb43')}</p>
                <p class="agent-defaults-note">{tr('m5e0f82ec0146')}</p>
              </>
            }
          >
            <label>
              {tr('r16ResponseStyle')}
              <select value={style()} onChange={(e) => setStyle(e.currentTarget.value)}>
                <option value="live">{tr('r16ResponseLive')}</option>
                <option value="final">{tr('r16ResponseFinal')}</option>
              </select>
            </label>
            <label>
              {tr('m5458642e1d3d')}
              <textarea
                rows="8"
                maxlength="16000"
                value={shared()}
                onInput={(e) => setShared(e.currentTarget.value)}
              />
            </label>
            <p>{tr('m619f6c1e3c06')}</p>
          </Show>
        </div>
        <button class="primary">
          {tr('mf5f25c5769e6')}
          {label(props.name)}
        </button>
      </fieldset>
    </form>
  );
}
