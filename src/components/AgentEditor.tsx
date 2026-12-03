import { createSignal, For, Show } from 'solid-js';
import type { Agent } from '../../shared/types';
import { act, snapshot } from '../api';
import Avatar from './Avatar';
import Icon from './Icon';
import { Modal, Field } from './UI';
export default function AgentEditor(props: {
  agent?: Agent;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [name, setName] = createSignal(props.agent?.name || '');
  const [title, setTitle] = createSignal(props.agent?.title || '');
  const [instructions, setInstructions] = createSignal(props.agent?.instructions || '');
  const [hue, setHue] = createSignal(props.agent?.hue ?? 260);
  const [shape, setShape] = createSignal(props.agent?.shape ?? 0);
  const [provider, setProvider] = createSignal(props.agent?.provider || 'demo');
  const [model, setModel] = createSignal(props.agent?.model || 'demo-v1');
  const [busy, setBusy] = createSignal(false);
  const providers = () => snapshot()?.providers.filter((p) => p.enabled) || [];
  async function save(e: SubmitEvent) {
    e.preventDefault();
    setBusy(true);
    const a = await act<Agent>(props.agent?.id ? 'agent.update' : 'agent.create', {
      ...(props.agent?.id ? { id: props.agent.id } : {}),
      name: name(),
      title: title(),
      instructions: instructions(),
      hue: hue(),
      shape: shape(),
      provider: provider(),
      model: model(),
    });
    setBusy(false);
    if (a) {
      props.onCreated(a.id);
      props.onClose();
    }
  }
  return (
    <Modal
      title={props.agent?.id ? 'Edit agent' : 'Meet your next teammate'}
      description="A little personality. A clear purpose. A space of their own."
      onClose={props.onClose}
    >
      <form onSubmit={save}>
        <div class="avatar-editor">
          <Avatar hue={hue()} shape={shape()} size={92} />
          <button
            class="subtle small"
            type="button"
            onClick={() => {
              setShape(Math.floor(Math.random() * 6));
              setHue(Math.floor(Math.random() * 360));
            }}
          >
            <Icon name="refresh" size={13} /> Random face
          </button>
        </div>
        <div class="swatches">
          <For each={[0, 22, 42, 65, 100, 150, 174, 195, 216, 240, 260, 280, 305, 325, 345]}>
            {(v) => (
              <button
                type="button"
                aria-label={`Avatar hue ${v}`}
                aria-pressed={hue() === v}
                style={{ background: `hsl(${v} 65% 60%)` }}
                onClick={() => setHue(v)}
              />
            )}
          </For>
        </div>
        <div class="form-grid">
          <Field label="Name">
            <input
              required
              maxlength={80}
              placeholder="e.g. Atlas"
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </Field>
          <Field label="Role">
            <input
              maxlength={200}
              placeholder="What will they help with?"
              value={title()}
              onInput={(e) => setTitle(e.currentTarget.value)}
            />
          </Field>
        </div>
        <Field
          label="Instructions"
          hint="Give your agent context, a working style, and a clear mission."
        >
          <textarea
            rows={3}
            maxlength={32000}
            placeholder="You're a thoughtful research partner. Find the useful signal in the noise…"
            value={instructions()}
            onInput={(e) => setInstructions(e.currentTarget.value)}
          />
        </Field>
        <div class="form-grid">
          <Field label="Provider">
            <select
              value={provider()}
              onChange={(e) => {
                setProvider(e.currentTarget.value);
                setModel(
                  providers().find((p) => p.id === e.currentTarget.value)?.models[0] || 'demo-v1',
                );
              }}
            >
              <option value="demo">Offline demo</option>
              <For each={providers().filter((p) => p.id !== 'demo')}>
                {(p) => <option value={p.id}>{p.name}</option>}
              </For>
            </select>
          </Field>
          <Field label="Model">
            <select value={model()} onChange={(e) => setModel(e.currentTarget.value)}>
              <For each={providers().find((p) => p.id === provider())?.models || ['demo-v1']}>
                {(m) => <option value={m}>{m}</option>}
              </For>
            </select>
          </Field>
        </div>
        <div class="notice">
          <Icon name="shield" size={16} />
          <span>
            <Show
              when={provider() === 'demo'}
              fallback="Runs using the selected provider on this computer."
            >
              Demo provider works offline. Replies are simulated and clearly labeled.
            </Show>
          </span>
        </div>
        <footer class="modal-footer">
          <button type="button" class="subtle" onClick={props.onClose}>
            Cancel
          </button>
          <button class="primary" type="submit" disabled={busy() || !name().trim()}>
            {busy() ? 'Saving…' : props.agent?.id ? 'Save changes' : 'Create agent'}
            <Icon name="arrow" size={15} />
          </button>
        </footer>
      </form>
    </Modal>
  );
}
