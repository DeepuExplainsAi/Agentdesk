import { t as tr, label } from '../i18n';
import { RunnerManager } from './Depth';
import { createSignal, For, Show } from 'solid-js';
import type { Provider } from '../../shared/types';
import { act, snapshot, notify } from '../api';
import Icon from './Icon';
import { Badge, Field, Modal, IconButton } from './UI';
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
  const provider = () => snapshot()?.providers.find((p) => p.id === selected());
  const soon = () => setManager(true);
  return (
    <div class="provider-settings">
      <button onClick={() => setManager(true)}>{tr('mfff342ae5834')}</button>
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
              <span class="provider-default">
                {snapshot()?.providers.some((p) => p.environmentManaged && p.enabled)
                  ? tr('meb70c3bc14fa')
                  : tr('mba46a37abfeb')}
              </span>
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
                <button class="provider-list-row" onClick={soon}>
                  <span class="provider-letter" style={{ color: p.color }}>
                    {p.letter}
                  </span>
                  <span>
                    <strong>{p.name}</strong>
                    <small>{tr('m00922fd0efc2')}</small>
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
        <button class="provider-back" onClick={() => setSelected('')}>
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
          <Show when={provider()?.kind !== 'demo' && !provider()?.environmentManaged}>
            <button class="subtle small" onClick={() => setEditing(provider())}>
              {tr('m464c4ffd019e')}
            </button>
          </Show>
        </div>
        <div class="setting-row">
          <span>
            <strong>{tr('m5bcf311b19d8')}</strong>
            <small>{tr('m5b1746c445ba')}</small>
          </span>
          <button
            class="subtle small"
            disabled={busy()}
            onClick={async () => {
              setBusy(true);
              const r = await act('provider.probe', { id: provider()!.id });
              setBusy(false);
              if (r) {
                setModels(r.models);
                notify(tr('mf2aa5334e584', { v0: r.models.length }));
              }
            }}
          >
            {busy() ? tr('mec963ffc911b') : tr('m9d60841e0a78')}
          </button>
        </div>
        <Show when={provider()?.environmentManaged}>
          <div class="notice">{tr('m0a71ec1f6c2e')}</div>
        </Show>
        <h3 class="provider-other-heading">{tr('md17d2d78d76e')}</h3>
        <p class="provider-model-note">
          {models().length}
          {tr('m94c6223deb2f')}
        </p>
        <For each={models()}>
          {(m) => (
            <div class="provider-model-row">
              <span>{m}</span>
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
      <Show when={editing() !== undefined}>
        <ProviderForm provider={editing() || undefined} onClose={() => setEditing(undefined)} />
      </Show>
    </div>
  );
}
function ProviderForm(props: { provider?: Provider; onClose: () => void }) {
  const [name, setName] = createSignal(props.provider?.name || '');
  const [baseUrl, setBaseUrl] = createSignal(props.provider?.baseUrl || '');
  const [models, setModels] = createSignal(props.provider?.models.join(', ') || '');
  const [key, setKey] = createSignal('');
  const [saving, setSaving] = createSignal(false);
  return (
    <Modal
      title={props.provider ? tr('m5d09c4b4f821') : tr('ma002b3f35f99')}
      description={tr('m3efc8a186758')}
      onClose={props.onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          const p = await act('provider.save', {
            id: props.provider?.id,
            name: name(),
            baseUrl: baseUrl(),
            models: models()
              .split(',')
              .map((m) => m.trim())
              .filter(Boolean),
            ...(key() ? { apiKey: key() } : {}),
            enabled: true,
          });
          setSaving(false);
          if (p) props.onClose();
        }}
      >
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
        <footer class="modal-footer">
          <Show when={props.provider}>
            <button
              type="button"
              class="danger"
              style={{ 'margin-right': 'auto' }}
              onClick={async () => {
                const r = await act('provider.delete', { id: props.provider!.id });
                if (r) props.onClose();
              }}
            >
              {tr('mc3812fc4acb8')}
            </button>
            <Show when={props.provider?.hasKey}>
              <button
                type="button"
                class="subtle"
                onClick={async () => {
                  const p = props.provider!;
                  const r = await act('provider.save', { ...p, apiKey: '' });
                  if (r) props.onClose();
                }}
              >
                {tr('m81c45fd9b904')}
              </button>
            </Show>
          </Show>
          <button type="button" class="subtle" onClick={props.onClose}>
            {tr('m19766ed6ccb2')}
          </button>
          <button class="primary" disabled={saving()}>
            {saving() ? tr('m23e39291d613') : tr('m4986554fbf65')}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
