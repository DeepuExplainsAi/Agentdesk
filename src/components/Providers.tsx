import { createSignal, For, Show } from 'solid-js';
import type { Provider } from '../../shared/types';
import { act, snapshot, notify } from '../api';
import Icon from './Icon';
import { Badge, Field, Modal, IconButton } from './UI';
const nativeProviders = [
  {
    name: 'Codex',
    letter: '◉',
    color: '#c8c8c8',
    description: 'Your coding partner, powered by OpenAI.',
  },
  {
    name: 'Claude Code',
    letter: '✳',
    color: '#d5a184',
    description: 'Thoughtful code, from terminal to workspace.',
  },
  { name: 'Gemini', letter: '✦', color: '#9db0e5', description: 'Explore ideas with Google’s AI.' },
  {
    name: 'OpenCode',
    letter: '◧',
    color: '#aaa0bc',
    description: 'An open-source agent for your terminal.',
  },
  {
    name: 'Cursor',
    letter: '◈',
    color: '#c7c4cb',
    description: 'Bring your favorite coding agent along.',
  },
  {
    name: 'Ollama',
    letter: '◌',
    color: '#ddd5e5',
    description: 'Your models. Your machine. Your rules.',
  },
];
export default function Providers() {
  const [editing, setEditing] = createSignal<Provider | null | undefined>();
  const [busy, setBusy] = createSignal('');
  return (
    <div class="page-content">
      <div class="page-heading">
        <div>
          <div class="eyebrow">THE BRAINS BEHIND YOUR TEAM</div>
          <h1>A model for every mind.</h1>
          <p>Connect your providers. Give each teammate the right tools to think.</p>
        </div>
        <button class="primary" onClick={() => setEditing(null)}>
          <Icon name="plus" size={15} />
          Add provider
        </button>
      </div>
      <div class="section-heading">
        <h2>Your providers</h2>
        <Badge>{snapshot()?.providers.length || 1} available</Badge>
      </div>
      <div class="provider-grid">
        <For each={snapshot()?.providers}>
          {(p) => (
            <div class="provider-card">
              <div class="provider-card-top">
                <div
                  class="provider-logo"
                  style={{ color: p.kind === 'demo' ? '#c6a9ef' : '#91bfbd' }}
                >
                  <Icon name={p.kind === 'demo' ? 'sparkles' : 'globe'} size={23} />
                </div>
                <Badge tone={p.kind === 'demo' ? 'green' : p.enabled ? '' : 'orange'}>
                  {p.kind === 'demo' ? 'Ready to use' : p.enabled ? 'Configured' : 'Disabled'}
                </Badge>
                <Show when={p.kind !== 'demo'}>
                  <IconButton icon="edit" label={`Edit ${p.name}`} onClick={() => setEditing(p)} />
                </Show>
              </div>
              <h3>{p.name}</h3>
              <p>
                {p.kind === 'demo'
                  ? 'Try AgentDesk without a key or an internet connection. Simulated replies, real possibilities.'
                  : p.baseUrl}
              </p>
              <div class="provider-models">
                <For each={p.models.slice(0, 3)}>{(m) => <span>{m}</span>}</For>
              </div>
              <footer>
                <span>
                  <span class="status-dot" />
                  {p.kind === 'demo'
                    ? 'No setup needed'
                    : p.hasKey
                      ? 'API key saved securely'
                      : 'No API key'}
                </span>
                <button
                  onClick={async () => {
                    setBusy(p.id);
                    const r = await act('provider.probe', { id: p.id });
                    setBusy('');
                    if (r)
                      notify(
                        `${r.models.length} model${r.models.length === 1 ? '' : 's'} available${r.models.length ? ': ' + r.models.slice(0, 5).join(', ') : ''}`,
                      );
                  }}
                >
                  {busy() === p.id ? 'Checking…' : 'Test connection'}
                  <Icon name="arrow" size={12} />
                </button>
              </footer>
            </div>
          )}
        </For>
        <button class="provider-add" onClick={() => setEditing(null)}>
          <span>
            <Icon name="plus" size={22} />
          </span>
          <strong>Bring your own model</strong>
          <p>
            OpenAI-compatible endpoints,
            <br />
            LM Studio, Ollama, and more.
          </p>
          <small>
            Add custom provider <Icon name="arrow" size={12} />
          </small>
        </button>
      </div>
      <div class="section-heading space">
        <h2>Built for your favorite agents</h2>
        <Badge>DESKTOP RUNTIMES</Badge>
      </div>
      <div class="native-provider-list">
        <For each={nativeProviders}>
          {(p) => (
            <div>
              <span class="native-logo" style={{ color: p.color }}>
                {p.letter}
              </span>
              <span>
                <strong>{p.name}</strong>
                <small>{p.description}</small>
              </span>
              <button
                class="subtle small"
                onClick={() =>
                  notify('Coming soon · Native CLI installation requires the desktop runtime.')
                }
              >
                Coming soon
                <Icon name="download" size={12} />
              </button>
            </div>
          )}
        </For>
      </div>
      <div class="notice">
        <Icon name="shield" size={17} />
        <span>
          Your keys stay encrypted on this computer. AgentDesk never sells model usage.
          <br />
          Custom providers make real network requests. Native CLI sign-in and downloads are coming
          soon.
        </span>
      </div>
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
