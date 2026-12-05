import { t as tr, label } from '../i18n';
import { createSignal, For, Show } from 'solid-js';
import { snapshot, act } from '../api';
export default function LocalPreferences(props: { name: string }) {
  const current = () => snapshot()?.settings;
  const [shared, setShared] = createSignal(String(current()?.sharedInstructions || ''));
  const [instructions, setInstructions] = createSignal(
    String(current()?.defaultInstructions || ''),
  );
  const [provider, setProvider] = createSignal(String(current()?.defaultProvider || ''));
  const [model, setModel] = createSignal(String(current()?.defaultModel || ''));
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        await act(
          'settings.update',
          props.name === 'Personality'
            ? { sharedInstructions: shared() }
            : {
                defaultInstructions: instructions(),
                defaultProvider: provider(),
                defaultModel: model(),
              },
        );
      }}
    >
      <h3 class="settings-section-label">
        {props.name === 'Personality' ? tr('m1ec4baa68605') : tr('md489c2d2ee19')}
      </h3>
      <div class="settings-group">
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
                    {(p) => <option value={p.id}>{p.name}</option>}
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
              <p>{tr('m5e0f82ec0146')}</p>
            </>
          }
        >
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
    </form>
  );
}
