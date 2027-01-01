import ProviderPreferences from './ProviderPreferences';
import { t as tr, label } from '../i18n';
import { RunnerManager } from './Depth';
import { createSignal, onCleanup, For, Show } from 'solid-js';
import type { Provider, Snapshot } from '../../shared/types';
import { command, setSnapshot, snapshot, notify, identity } from '../api';
import Icon from './Icon';
import { Badge, Field, Modal, Toggle } from './UI';
const nativeProviders = [
  {
    name: 'Codex',
    letter: '◉',
    color: 'var(--color-c8c8c8)',
    description: 'Your coding partner, powered by OpenAI.',
  },
  {
    name: 'Claude Code',
    letter: '✳',
    color: 'var(--color-d5a184)',
    description: 'Thoughtful code, from terminal to workspace.',
  },
  {
    name: 'Gemini',
    letter: '✦',
    color: 'var(--color-9db0e5)',
    description: 'Explore ideas with Google’s AI.',
  },
  {
    name: 'OpenCode',
    letter: '◧',
    color: 'var(--color-aaa0bc)',
    description: 'An open-source agent for your terminal.',
  },
  {
    name: 'Cursor',
    letter: '◈',
    color: 'var(--color-c7c4cb)',
    description: 'Bring your favorite coding agent along.',
  },
  {
    name: 'Ollama',
    letter: '◌',
    color: 'var(--color-ddd5e5)',
    description: 'Your models. Your machine. Your rules.',
  },
];
export default function Providers() {
  const [manager, setManager] = createSignal(false);
  const [editing, setEditing] = createSignal<Provider | null | undefined>();
  const [selected, setSelected] = createSignal('');
  const [query, setQuery] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [models, setModels] = createSignal<string[]>([]);
  const [modelQuery, setModelQuery] = createSignal('');
  const [error, setError] = createSignal('');
  let mounted = true;
  onCleanup(() => {
    mounted = false;
  });
  // The server refuses to turn off a model that is still assigned (default, current, pending).
  // The switch says so up front instead of sending a request the server will refuse.
  const inUse = (m: string) => {
    const p = provider();
    const s = snapshot();
    if (!p || !s) return false;
    return (
      (s.settings.defaultProvider === p.id && s.settings.defaultModel === m) ||
      s.agents.some(
        (a) =>
          (a.provider === p.id && a.model === m) ||
          (a.pendingProvider === p.id && (a.pendingModel ?? a.model) === m),
      )
    );
  };
  // Turning on is always allowed; only turning off an assigned model is refused.
  const blocksOff = (m: string) => !provider()?.disabledModels?.includes(m) && inUse(m);
  const mutate = async (name: string, input: unknown) => {
    if (busy()) return;
    setBusy(true);
    setError('');
    try {
      const result = await command(name, input);
      if (name !== 'provider.probe') {
        const next = await command<Snapshot>('workspace.snapshot');
        if (mounted) setSnapshot(next);
      }
      return result;
    } catch (e) {
      if (mounted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (mounted) setBusy(false);
    }
  };
  const provider = () => snapshot()?.providers.find((p) => p.id === selected());
  return (
    <div class="provider-settings">
      <button class="provider-manager-chip" onClick={() => setManager(true)}>{tr('mfff342ae5834')}</button>
      <Show when={manager()}>
        <Modal title={tr('md724b5914c82')} onClose={() => setManager(false)} wide>
          <RunnerManager />
        </Modal>
      </Show>
      <Show
        when={provider()}
        fallback={
          <>
            <h1>{tr('m996c32b35f21')}</h1>
            <div class="setting-row">
              <span>
                <strong>{tr('mcf5461dc690f')}</strong>
                <small>{tr('m3f97a80cd23e')}</small>
              </span>
              <DefaultProvider />
            </div>
            <div class="provider-list-heading">
              <h3>{tr('m22965568d22a')}</h3>
              <input
                aria-label={tr('mc63a3f5870fa')}
                placeholder={tr('mc63a3f5870fa')}
                value={query()}
                onInput={(e) => setQuery(e.currentTarget.value)}
              />
            </div>
            <For
              each={snapshot()?.providers.filter((p) =>
                p.name.toLowerCase().includes(query().toLowerCase()),
              )}
            >
              {(p) => (
                <button
                  class="provider-list-row"
                  onClick={() => {
                    setSelected(p.id);
                    setModels(p.models);
                    setModelQuery('');
                    setError('');
                  }}
                >
                  <Icon name={p.kind === 'demo' ? 'sparkles' : 'globe'} size="var(--size-20px)" />
                  <span>
                    <strong>{p.name}</strong>
                    <small>
                      {p.kind === 'demo'
                        ? tr('mcdfb3af95dd2')
                        : p.enabled
                          ? tr('mf84046607ce8')
                          : p.environmentManaged
                            ? tr('mdadee4722ed3')
                            : tr('m75081b593d15')}
                    </small>
                  </span>
                  <Icon name="right" size="var(--size-14px)" />
                </button>
              )}
            </For>
            <h3 class="provider-other-heading">{tr('mad284ed0a527')}</h3>
            <For
              each={nativeProviders.filter((p) =>
                p.name.toLowerCase().includes(query().toLowerCase()),
              )}
            >
              {(p) => (
                <button class="provider-list-row" disabled title={tr('r16ProviderUnavailable')}>
                  <span class="provider-letter" style={{ color: p.color }}>
                    {p.letter}
                  </span>
                  <span>
                    <strong>{p.name}</strong>
                    <small class="soon-reason">{tr('r16ProviderUnavailable')}</small>
                  </span>
                  <Icon name="right" size="var(--size-14px)" />
                </button>
              )}
            </For>
            <button class="provider-list-row" onClick={() => setEditing(null)}>
              <Icon name="plus" size="var(--size-20px)" />
              <span>
                <strong>{tr('mfd7fe95ed4c5')}</strong>
                <small>{tr('mb519a2cc970f')}</small>
              </span>
              <Icon name="right" size="var(--size-14px)" />
            </button>
          </>
        }
      >
        <button
          class="provider-back"
          disabled={busy()}
          onClick={() => {
            setSelected('');
            setError('');
          }}
        >
          <Icon name="back" size="var(--size-14px)" />
          {tr('m996c32b35f21')}
        </button>
        <h1>
          {provider()?.name}{' '}
          <Badge tone={provider()?.enabled ? 'green' : undefined}>
            {provider()?.kind === 'demo'
              ? tr('me674447337e8')
              : provider()?.enabled
                ? tr('m84aebc69a1bf')
                : tr('mdd1841d29502')}
          </Badge>
        </h1>
        <Show
          when={identity()?.role === 'owner'}
          fallback={<p>{tr('r17ProviderOwnerPreferences')}</p>}
        >
          <ProviderPreferences
            id={provider()!.id}
            allowKeys={provider()?.kind === 'openai' && !provider()?.environmentManaged}
          />
        </Show>
        <h3 class="provider-other-heading">{tr('m5bbbe53187ad')}</h3>
        <div class="setting-row">
          <span>
            <strong>
              {provider()?.kind === 'demo'
                ? tr('m572ca3ee73f4')
                : provider()?.hasKey
                  ? tr('m73449404d845')
                  : tr('mda5da742ba6a')}
            </strong>
            <small>{provider()?.kind === 'demo' ? tr('m1bc457d5791d') : tr('me1844c7594d1')}</small>
          </span>
          <Show when={provider()?.kind === 'openai' && !provider()?.environmentManaged}>
            <button class="subtle small" disabled={busy()} onClick={() => setEditing(provider())}>
              {tr('m464c4ffd019e')}
            </button>
          </Show>
        </div>
        <Show when={provider()?.kind === 'cli'}>
          <button onClick={() => setManager(true)}>{tr('mfff342ae5834')}</button>
        </Show>
        <Show when={provider()?.kind === 'openai' && !provider()?.environmentManaged}>
          <div class="setting-row">
            <strong>{tr('m92c1cdfdf4cb')}</strong>
            <Toggle
              label={tr('m92c1cdfdf4cb')}
              value={!!provider()?.enabled}
              disabled={busy()}
              onChange={(enabled) => void mutate('provider.save', { ...provider()!, enabled })}
            />
          </div>
        </Show>
        <Show when={provider()?.kind !== 'cli'}>
          <div class="setting-row">
            <span>
              <strong>{tr('m5bcf311b19d8')}</strong>
              <small>{tr('m5b1746c445ba')}</small>
            </span>
            <button
              class="subtle small"
              disabled={busy()}
              onClick={async () => {
                const id = provider()!.id;
                const r = await mutate('provider.probe', { id });
                if (r && mounted && selected() === id) {
                  setModels(r.models);
                  notify(tr('mf2aa5334e584', { v0: r.models.length }));
                }
              }}
            >
              {busy() ? tr('mec963ffc911b') : tr('m9d60841e0a78')}
            </button>
          </div>
        </Show>
        <Show when={provider()?.environmentManaged}>
          <div class="notice">{tr('m0a71ec1f6c2e')}</div>
        </Show>
        <h3 class="provider-other-heading">{tr('md17d2d78d76e')}</h3>
        <p class="provider-model-note">
          {models().length}
          {tr('m94c6223deb2f')}
        </p>

        <Field label={tr('r16ProviderModelSearch')}>
          <input value={modelQuery()} onInput={(e) => setModelQuery(e.currentTarget.value)} />
        </Field>
        <Show
          when={
            !models().filter((m) => m.toLowerCase().includes(modelQuery().toLowerCase())).length
          }
        >
          <p role="status">{tr('r16ProviderNoModels')}</p>
        </Show>
        <Show when={identity()?.role !== 'owner'}>
          <p>{tr('r17ProviderOwnerModels')}</p>
        </Show>
        <For each={models().filter((m) => m.toLowerCase().includes(modelQuery().toLowerCase()))}>
          {(m) => (
            <div class="provider-model-row">
              <span>{m}</span>
              <Toggle
                label={m}
                value={!provider()?.disabledModels?.includes(m)}
                disabled={
                  busy() ||
                  !provider()?.models.includes(m) ||
                  identity()?.role !== 'owner' ||
                  blocksOff(m)
                }
                title={blocksOff(m) ? tr('m1ae8d3f5c2b9') : undefined}
                onChange={(enabled) =>
                  void mutate('provider.modelUse', { id: provider()!.id, model: m, enabled })
                }
              />
              <Badge>
                {provider()?.kind === 'demo'
                  ? tr('me674447337e8')
                  : provider()?.enabled
                    ? tr('m84aebc69a1bf')
                    : tr('mdd1841d29502')}
              </Badge>
            </div>
          )}
        </For>
      </Show>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
      <Show when={editing() !== undefined}>
        <ProviderForm provider={editing() || undefined} onClose={() => setEditing(undefined)} />
      </Show>
    </div>
  );
}
function ProviderForm(props: { provider?: Provider; onClose: () => void }) {
  // Remove is two steps: the first click asks, the second deletes (AUD-00-089).
  const [confirmingRemove, setConfirmingRemove] = createSignal(false);
  const [name, setName] = createSignal(props.provider?.name || '');
  const [baseUrl, setBaseUrl] = createSignal(props.provider?.baseUrl || '');
  const [models, setModels] = createSignal(props.provider?.models.join(', ') || '');
  // Per-model details (AUD-00-086): text drafts keyed by model ID, sent as modelDetails on save.
  type DetailDraft = {
    displayName: string;
    contextWindow: string;
    maxOutput: string;
    reasoningEfforts: string;
    inputModalities: string;
  };
  const emptyDraft: DetailDraft = {
    displayName: '',
    contextWindow: '',
    maxOutput: '',
    reasoningEfforts: '',
    inputModalities: '',
  };
  const [drafts, setDrafts] = createSignal<Record<string, DetailDraft>>(
    Object.fromEntries(
      (props.provider?.modelDetails || []).map((d) => [
        d.id,
        {
          displayName: d.displayName || '',
          contextWindow: d.contextWindow ? String(d.contextWindow) : '',
          maxOutput: d.maxOutput ? String(d.maxOutput) : '',
          reasoningEfforts: (d.reasoningEfforts || []).join(', '),
          inputModalities: (d.inputModalities || []).join(', '),
        },
      ]),
    ),
  );
  const splitList = (value: string) =>
    value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  const modelIds = () => [...new Set(splitList(models()))];
  const draftOf = (id: string) => drafts()[id] ?? emptyDraft;
  const patchDraft = (id: string, patch: Partial<DetailDraft>) =>
    setDrafts({ ...drafts(), [id]: { ...draftOf(id), ...patch } });
  const modelDetailsPayload = () =>
    modelIds().flatMap((id) => {
      const d = draftOf(id);
      const detail: Record<string, unknown> = { id };
      if (d.displayName.trim()) detail.displayName = d.displayName.trim();
      if (d.contextWindow.trim()) detail.contextWindow = Number(d.contextWindow);
      if (d.maxOutput.trim()) detail.maxOutput = Number(d.maxOutput);
      const efforts = splitList(d.reasoningEfforts);
      if (efforts.length) detail.reasoningEfforts = efforts;
      const modalities = splitList(d.inputModalities);
      if (modalities.length) detail.inputModalities = modalities;
      return Object.keys(detail).length > 1 ? [detail] : [];
    });
  const [key, setKey] = createSignal('');
  const [saving, setSaving] = createSignal(false);
  const [applied, setApplied] = createSignal(false);
  const [error, setError] = createSignal('');
  const close = () => {
    if (!saving()) props.onClose();
  };
  const mutate = async (name: string, input: unknown) => {
    if (saving()) return;
    setSaving(true);
    setError('');
    try {
      if (!applied()) {
        await command(name, input);
        setApplied(true);
        setKey('');
      }
      setSnapshot(await command<Snapshot>('workspace.snapshot'));
      props.onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      title={props.provider ? tr('m5d09c4b4f821') : tr('ma002b3f35f99')}
      description={tr('m3efc8a186758')}
      onClose={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await mutate('provider.save', {
            id: props.provider?.id,
            name: name(),
            baseUrl: baseUrl(),
            models: models()
              .split(',')
              .map((m) => m.trim())
              .filter(Boolean),
            modelDetails: modelDetailsPayload(),
            ...(key() ? { apiKey: key() } : {}),
            enabled: props.provider?.enabled ?? true,
          });
        }}
      >
        <Show when={error()}>
          <p role="alert">{error()}</p>
        </Show>
        <Show when={applied()}>
          <p role="status">{tr('r16ProviderSavedRefresh')}</p>
          <button type="button" disabled={saving()} onClick={() => void mutate('', {})}>
            {tr('m0e9161011702')}
          </button>
        </Show>
        <fieldset class="provider-form-fields" disabled={saving() || applied()}>
          <Field label={tr('m2b7f6a84de91')}>
            <input
              required
              placeholder={tr('m3be87498294f')}
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </Field>
          <Field
            label={tr('m70589413a3c9')}
            hint="Include /v1 if your server requires it. No credentials in the URL."
          >
            <input
              required
              type="url"
              placeholder={tr('m152b744e2b16')}
              value={baseUrl()}
              onInput={(e) => setBaseUrl(e.currentTarget.value)}
            />
          </Field>
          <Field
            label={tr('mc52dc612ce3a')}
            hint={
              props.provider?.hasKey
                ? 'A key is saved. Leave blank to keep it.'
                : 'Leave blank for local providers that do not need a key.'
            }
          >
            <input
              type="password"
              autocomplete="new-password"
              placeholder={props.provider?.hasKey ? tr('m6becb7727529') : tr('me3c28a4d426d')}
              value={key()}
              onInput={(e) => setKey(e.currentTarget.value)}
            />
          </Field>
          <Field
            label={tr('mce297ebe7f8a')}
            hint="Separate model IDs with commas. You can test model discovery after saving."
          >
            <input
              required
              placeholder={tr('m0e581d7fbdae')}
              value={models()}
              onInput={(e) => setModels(e.currentTarget.value)}
            />
          </Field>
          <Show when={modelIds().length}>
            <fieldset class="model-details">
              <legend>{tr('modelDetailsTitle')}</legend>
              <p class="muted">{tr('modelDetailsHint')}</p>
              <For each={modelIds()}>
                {(id) => (
                  <div class="setting-row" style={{ 'flex-direction': 'column', 'align-items': 'stretch' }}>
                    <strong>{id}</strong>
                    <Field label={tr('modelDisplayName')}>
                      <input
                        value={draftOf(id).displayName}
                        onInput={(e) => patchDraft(id, { displayName: e.currentTarget.value })}
                      />
                    </Field>
                    <Field label={tr('modelContextWindow')}>
                      <input
                        type="number"
                        min="1"
                        value={draftOf(id).contextWindow}
                        onInput={(e) => patchDraft(id, { contextWindow: e.currentTarget.value })}
                      />
                    </Field>
                    <Field label={tr('modelMaxOutput')}>
                      <input
                        type="number"
                        min="1"
                        value={draftOf(id).maxOutput}
                        onInput={(e) => patchDraft(id, { maxOutput: e.currentTarget.value })}
                      />
                    </Field>
                    <Field label={tr('modelReasoningEfforts')}>
                      <input
                        value={draftOf(id).reasoningEfforts}
                        onInput={(e) => patchDraft(id, { reasoningEfforts: e.currentTarget.value })}
                      />
                    </Field>
                    <Field label={tr('modelInputModalities')}>
                      <input
                        value={draftOf(id).inputModalities}
                        onInput={(e) => patchDraft(id, { inputModalities: e.currentTarget.value })}
                      />
                    </Field>
                  </div>
                )}
              </For>
            </fieldset>
          </Show>
          <footer class="modal-footer">
            <Show when={props.provider}>
              <Show
                when={confirmingRemove()}
                fallback={
                  <button
                    type="button"
                    class="danger"
                    style={{ 'margin-right': 'auto' }}
                    onClick={() => setConfirmingRemove(true)}
                  >
                    {tr('mc3812fc4acb8')}
                  </button>
                }
              >
                <div class="confirm-remove" role="alertdialog" style={{ 'margin-right': 'auto' }}>
                  <strong>{tr('providerRemoveTitle')}</strong>
                  <p>{tr('providerRemoveBody')}</p>
                  <button
                    type="button"
                    class="danger"
                    onClick={async () => {
                      await mutate('provider.delete', { id: props.provider!.id });
                    }}
                  >
                    {tr('providerRemoveConfirm')}
                  </button>
                  <button type="button" onClick={() => setConfirmingRemove(false)}>
                    {tr('providerRemoveCancel')}
                  </button>
                </div>
              </Show>
              <Show when={props.provider?.hasKey}>
                <button
                  type="button"
                  class="subtle"
                  onClick={async () => {
                    const p = props.provider!;
                    await mutate('provider.save', { ...p, apiKey: '' });
                  }}
                >
                  {tr('m81c45fd9b904')}
                </button>
              </Show>
            </Show>
            <button type="button" class="subtle" onClick={close}>
              {tr('m19766ed6ccb2')}
            </button>
            <button class="primary" disabled={saving()}>
              {saving() ? tr('m23e39291d613') : tr('m4986554fbf65')}
            </button>
          </footer>
        </fieldset>
      </form>
    </Modal>
  );
}

function DefaultProvider() {
  const [provider, setProvider] = createSignal(String(snapshot()?.settings.defaultProvider || ''));
  const [model, setModel] = createSignal(String(snapshot()?.settings.defaultModel || ''));
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal('');
  const choices = () => snapshot()?.providers.filter((p) => p.enabled) || [];
  return (
    <form
      class="provider-default-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (saving()) return;
        setSaving(true);
        setError('');
        try {
          await command('settings.update', { defaultProvider: provider(), defaultModel: model() });
          setSnapshot(await command<Snapshot>('workspace.snapshot'));
          notify(tr('r16ProviderDefaultSaved'));
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
        } finally {
          setSaving(false);
        }
      }}
    >
      <Field label={tr('mcf5461dc690f')}>
        <select
          disabled={saving()}
          value={provider()}
          onChange={(e) => {
            const id = e.currentTarget.value;
            setProvider(id);
            const selectedProvider = choices().find((p) => p.id === id);
            setModel(
              selectedProvider?.models.find((m) => !selectedProvider.disabledModels?.includes(m)) ||
                '',
            );
          }}
        >
          <option value="">{tr('r16ProviderAutomatic')}</option>
          <For each={choices()}>
            {(p) => (
              <option value={p.id} selected={provider() === p.id}>
                {p.name}
              </option>
            )}
          </For>
        </select>
      </Field>
      <Show when={provider()}>
        <Field label={tr('m3840d9d29421')}>
          <select
            disabled={saving()}
            value={model()}
            onChange={(e) => setModel(e.currentTarget.value)}
          >
            <For
              each={
                choices()
                  .find((p) => p.id === provider())
                  ?.models.filter(
                    (m) =>
                      !choices()
                        .find((p) => p.id === provider())
                        ?.disabledModels?.includes(m),
                  ) || []
              }
            >
              {(m) => (
                <option value={m} selected={model() === m}>
                  {m}
                </option>
              )}
            </For>
          </select>
        </Field>
      </Show>
      <button disabled={saving()} type="submit">
        {tr('m4986554fbf65')}
      </button>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
    </form>
  );
}
