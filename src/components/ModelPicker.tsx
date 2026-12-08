import { Portal } from 'solid-js/web';
import { createMemo, createSignal, For, Show } from 'solid-js';
import type { Agent, Provider } from '../../shared/types';
import { t, label } from '../i18n';
import { Field, Modal } from './UI';
import Icon from './Icon';

export type ModelChoice = { provider: string; model: string; effort: NonNullable<Agent['effort']> };
/** A view over configured models, not an invented model/pricing catalog. */
export default function ModelPicker(props: {
  providers: Provider[];
  showEffort?: boolean;
  value: ModelChoice;
  onSelect: (choice: ModelChoice) => Promise<boolean>;
  onClose: () => void;
}) {
  const [choice, setChoice] = createSignal({ ...props.value });
  const [query, setQuery] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const groups = createMemo(() =>
    props.providers
      .map((provider) => ({
        provider,
        models: provider.models.filter(
          (model) =>
            !provider.disabledModels?.includes(model) &&
            `${provider.name} ${model}`.toLowerCase().includes(query().trim().toLowerCase()),
        ),
      }))
      .filter((group) => group.models.length),
  );
  const valid = () =>
    props.providers.some(
      (provider) =>
        provider.enabled &&
        provider.id === choice().provider &&
        provider.models.includes(choice().model) &&
        !provider.disabledModels?.includes(choice().model),
    );
  return (
    <Portal>
      <Modal
        title={t('mf6e05dcfcfa8')}
        onClose={() => {
          if (!busy()) props.onClose();
        }}
      >
        <form
          class="form-stack model-choice-dialog"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy() || !valid()) return;
            setBusy(true);
            setFailed(false);
            try {
              if (await props.onSelect(choice())) props.onClose();
              else setFailed(true);
            } catch {
              setFailed(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label={t('m10421935232f')}>
            <input
              type="search"
              value={query()}
              onInput={(event) => setQuery(event.currentTarget.value)}
            />
          </Field>
          <p>{t('r16ConfiguredModels')}</p>
          <div class="model-choice-groups">
            <For each={groups()}>
              {({ provider, models }) => (
                <section aria-label={provider.name}>
                  <h3>
                    <Icon name={provider.kind === 'demo' ? 'sparkles' : 'globe'} /> {provider.name}
                  </h3>
                  <For each={models}>
                    {(model) => (
                      <button
                        type="button"
                        class="model-choice-option"
                        disabled={!provider.enabled || busy()}
                        aria-pressed={choice().provider === provider.id && choice().model === model}
                        onClick={() => setChoice({ ...choice(), provider: provider.id, model })}
                      >
                        <span>{model}</span>
                        <Show when={choice().provider === provider.id && choice().model === model}>
                          <Icon name="check" />
                        </Show>
                      </button>
                    )}
                  </For>
                </section>
              )}
            </For>
            <Show when={!groups().length}>
              <p>{t('m9fa9b723a907')}</p>
            </Show>
          </div>
          <Show when={props.showEffort !== false}>
            <Field label={t('m3236aeec43e5')}>
              <select
                value={choice().effort}
                disabled={busy()}
                onChange={(event) =>
                  setChoice({
                    ...choice(),
                    effort: event.currentTarget.value as ModelChoice['effort'],
                  })
                }
              >
                <For each={['default', 'low', 'medium', 'high'] as const}>
                  {(effort) => <option value={effort}>{label(effort)}</option>}
                </For>
              </select>
            </Field>
          </Show>
          <Show when={failed()}>
            <p role="alert">{t('r16AgentSaveFailed')}</p>
          </Show>
          <button disabled={busy() || !valid()}>{t('mdd0ae7a5cbcf')}</button>
        </form>
      </Modal>
    </Portal>
  );
}
