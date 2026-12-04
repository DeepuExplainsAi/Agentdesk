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
      <button onClick={() => setManager(true)}>Command providers & accounts</button>
      <Show when={manager()}>
        <Modal title="Command provider manager" onClose={() => setManager(false)} wide>
          <RunnerManager />
        </Modal>
      </Show>
      <Show
        when={provider()}
        fallback={
          <>
            <h1>Providers</h1>
            <div class="setting-row">
              <span>
                <strong>Default provider</strong>
                <small>New agents start with this provider.</small>
              </span>
              <span class="provider-default">
                {snapshot()?.providers.some((p) => p.environmentManaged && p.enabled)
                  ? 'OpenRouter'
                  : 'Offline demo'}
              </span>
            </div>
            <div class="provider-list-heading">
              <h3>Connected</h3>
              <input
                aria-label="Search providers"
                placeholder="Search providers"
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
                        ? 'Available on this computer · Simulated replies'
                        : p.enabled
                          ? 'Configured on this computer'
                          : p.environmentManaged
                            ? 'Local .env key not configured'
                            : 'Disabled'}
                    </small>
                  </span>
                  <Icon name="right" size="var(--size-14px)" />
                </button>
              )}
            </For>
            <h3 class="provider-other-heading">Other providers</h3>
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
                    <small>Configure an installed JSONL adapter</small>
                  </span>
                  <Icon name="right" size="var(--size-14px)" />
                </button>
              )}
            </For>
            <button class="provider-list-row" onClick={() => setEditing(null)}>
              <Icon name="plus" size="var(--size-20px)" />
              <span>
                <strong>Add custom provider</strong>
                <small>OpenAI-compatible HTTP API</small>
              </span>
              <Icon name="right" size="var(--size-14px)" />
            </button>
          </>
        }
      >
        <button class="provider-back" onClick={() => setSelected('')}>
          <Icon name="back" size="var(--size-14px)" />
          Providers
        </button>
        <h1>
          {provider()?.name}{' '}
          <Badge tone={provider()?.enabled ? 'green' : undefined}>
            {provider()?.kind === 'demo'
              ? 'Available'
              : provider()?.enabled
                ? 'Configured'
                : 'Not configured'}
          </Badge>
        </h1>
        <h3 class="provider-other-heading">Sign-in</h3>
        <div class="setting-row">
          <span>
            <strong>
              {provider()?.kind === 'demo'
                ? 'No sign-in needed'
                : provider()?.hasKey
                  ? 'API key configured'
                  : 'No API key'}
            </strong>
            <small>
              {provider()?.kind === 'demo'
                ? 'Offline simulation. No model or tool execution.'
                : 'Configuration does not verify network connectivity.'}
            </small>
          </span>
          <Show when={provider()?.kind !== 'demo' && !provider()?.environmentManaged}>
            <button class="subtle small" onClick={() => setEditing(provider())}>
              Edit
            </button>
          </Show>
        </div>
        <div class="setting-row">
          <span>
            <strong>Test connection</strong>
            <small>Discover models from the provider.</small>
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
                notify(`${r.models.length} models available`);
              }
            }}
          >
            {busy() ? 'Checking…' : 'Check'}
          </button>
        </div>
        <Show when={provider()?.environmentManaged}>
          <div class="notice">
            The key is managed only in the private local .env file, never in the browser or
            database. Restart after changing OPENROUTER_API_KEY or OPENROUTER_MODEL. Provider model
            replies may incur charges; application credits are a separate preview.
          </div>
        </Show>
        <h3 class="provider-other-heading">Models</h3>
        <p class="provider-model-note">{models().length} models configured for the model picker.</p>
        <For each={models()}>
          {(m) => (
            <div class="provider-model-row">
              <span>{m}</span>
              <Badge>
                {provider()?.kind === 'demo'
                  ? 'Available'
                  : provider()?.enabled
                    ? 'Configured'
                    : 'Not configured'}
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
      title={props.provider ? 'Edit provider' : 'Connect a provider'}
      description="Use any OpenAI-compatible API. Your key stays on this computer."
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
        <Field label="Display name">
          <input
            required
            placeholder="e.g. Local studio"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </Field>
        <Field
          label="Base URL"
          hint="Include /v1 if your server requires it. No credentials in the URL."
        >
          <input
            required
            type="url"
            placeholder="http://127.0.0.1:1234/v1"
            value={baseUrl()}
            onInput={(e) => setBaseUrl(e.currentTarget.value)}
          />
        </Field>
        <Field
          label="API key (optional)"
          hint={
            props.provider?.hasKey
              ? 'A key is saved. Leave blank to keep it.'
              : 'Leave blank for local providers that do not need a key.'
          }
        >
          <input
            type="password"
            autocomplete="new-password"
            placeholder={props.provider?.hasKey ? 'Saved securely' : 'Paste your key'}
            value={key()}
            onInput={(e) => setKey(e.currentTarget.value)}
          />
        </Field>
        <Field
          label="Model IDs"
          hint="Separate model IDs with commas. You can test model discovery after saving."
        >
          <input
            required
            placeholder="e.g. gpt-4.1, my-local-model"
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
              Remove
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
                Remove key
              </button>
            </Show>
          </Show>
          <button type="button" class="subtle" onClick={props.onClose}>
            Cancel
          </button>
          <button class="primary" disabled={saving()}>
            {saving() ? 'Saving…' : 'Save provider'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
