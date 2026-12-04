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
        {props.name === 'Personality' ? 'Server instructions' : 'New agents'}
      </h3>
      <div class="settings-group">
        <Show
          when={props.name === 'Personality'}
          fallback={
            <>
              <label>
                Default provider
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
                  <option value="">Automatic (existing environment default)</option>
                  <For each={snapshot()?.providers.filter((p) => p.enabled)}>
                    {(p) => <option value={p.id}>{p.name}</option>}
                  </For>
                </select>
              </label>
              <Show when={provider()}>
                <label>
                  Default model
                  <select value={model()} onChange={(e) => setModel(e.currentTarget.value)}>
                    <For each={snapshot()?.providers.find((p) => p.id === provider())?.models}>
                      {(m) => <option>{m}</option>}
                    </For>
                  </select>
                </label>
              </Show>
              <label>
                Default instructions
                <textarea
                  rows="6"
                  maxlength="16000"
                  value={instructions()}
                  onInput={(e) => setInstructions(e.currentTarget.value)}
                />
              </label>
              <p>
                Applied only to newly created agents with no explicit instructions/provider.
                Existing agents are unchanged.
              </p>
            </>
          }
        >
          <label>
            Shared server instructions
            <textarea
              rows="8"
              maxlength="16000"
              value={shared()}
              onInput={(e) => setShared(e.currentTarget.value)}
            />
          </label>
          <p>
            Included in the next compatible/mock call for every agent. Do not put credentials here.
          </p>
        </Show>
      </div>
      <button class="primary">Save {props.name}</button>
    </form>
  );
}
