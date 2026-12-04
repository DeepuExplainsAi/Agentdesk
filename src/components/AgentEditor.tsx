import { t as tr } from '../i18n';
import { createSignal, createEffect, on, onCleanup, For, Show } from 'solid-js';
import type { Agent } from '../../shared/types';
import { act, snapshot, notify } from '../api';
import Avatar from './Avatar';
import Icon from './Icon';
import { Field } from './UI';
const colors = [260, 0, 24, 45, 85, 150, 173, 195, 215, 235, 275, 305, 330, 350, 28, 48, 210, 0];
export default function AgentEditor(props: {
  agent?: Agent;
  onClose: () => void;
  onCreated: (id: string) => void;
  onPanel?: (name: string) => void;
}) {
  const editing = !!props.agent?.id;
  const [faces, setFaces] = createSignal(false);
  const [name, setName] = createSignal(props.agent?.name || 'New agent');
  const [title, setTitle] = createSignal(props.agent?.title || '');
  const [instructions, setInstructions] = createSignal(props.agent?.instructions || '');
  const [hue, setHue] = createSignal(props.agent?.hue ?? 260);
  const [shape, setShape] = createSignal(props.agent?.shape ?? 0);
  const defaultProvider = () =>
    snapshot()?.providers.find((p) => p.environmentManaged && p.enabled);
  const [selection, setSelection] = createSignal(
    `${props.agent?.provider || defaultProvider()?.id || 'demo'}|${props.agent?.model || defaultProvider()?.models[0] || 'demo-v1'}`,
  );
  const [busy, setBusy] = createSignal(false);
  const providers = () => snapshot()?.providers.filter((p) => p.enabled) || [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let dirty = false;
  const persist = () => {
    if (!editing) return;
    dirty = false;
    const [provider, model] = selection().split('|');
    void act('agent.update', {
      id: props.agent!.id,
      name: name(),
      title: title(),
      instructions: instructions(),
      hue: hue(),
      shape: shape(),
      provider,
      model,
    });
  };
  createEffect(
    on(
      [name, title, instructions, hue, shape, selection],
      () => {
        if (!editing) return;
        dirty = true;
        clearTimeout(timer);
        timer = setTimeout(persist, 400);
      },
      { defer: true },
    ),
  );
  onCleanup(() => {
    clearTimeout(timer);
    if (dirty) persist();
  });
  async function save(e: SubmitEvent) {
    e.preventDefault();
    if (editing) {
      persist();
      return;
    }
    setBusy(true);
    const [provider, model] = selection().split('|');
    const a = await act<Agent>(editing ? 'agent.update' : 'agent.create', {
      ...(editing ? { id: props.agent!.id } : {}),
      name: name(),
      title: title(),
      instructions: instructions(),
      hue: hue(),
      shape: shape(),
      provider,
      model,
    });
    setBusy(false);
    if (a) {
      props.onCreated(a.id);
      props.onClose();
    }
  }
  return (
    <section
      class={`agent-editor ${editing ? 'editing-agent' : 'creating-agent'}`}
      aria-label={editing ? 'Agent settings' : 'New agent'}
    >
      <header class="editor-title">
        <span>
          <Icon name="bot" size="var(--size-14px)" />
          {editing ? 'Agent settings' : 'New agent'}
        </span>
        <button onClick={props.onClose}>
          {editing ? <Icon name="close" size="var(--size-14px)" /> : 'Cancel'}
        </button>
      </header>
      <form onSubmit={save}>
        <div
          class="avatar-editor"
          onClick={() => setFaces(!faces())}
          role={editing ? 'button' : undefined}
          tabindex={editing ? 0 : undefined}
          aria-label={editing ? 'Change avatar' : undefined}
          onKeyDown={(e) => {
            if (editing && (e.key === 'Enter' || e.key === ' ')) setFaces(!faces());
          }}
        >
          <Avatar hue={hue()} shape={shape()} size="var(--size-64px)" />
        </div>
        <Show when={!editing || faces()}>
          <div class="swatches">
            <For each={colors}>
              {(v, i) => (
                <button
                  type="button"
                  aria-label={`Avatar hue ${v} option ${i()}`}
                  aria-pressed={hue() === v}
                  style={{
                    '--swatch-hue': v,
                    '--swatch-saturation':
                      i() > 13
                        ? 'var(--swatch-muted-saturation)'
                        : 'var(--swatch-vivid-saturation)',
                    '--swatch-lightness':
                      i() > 13
                        ? `calc(var(--swatch-base-lightness) + ${i()} * var(--swatch-lightness-step))`
                        : 'var(--swatch-vivid-lightness)',
                    background: 'var(--swatch-background)',
                  }}
                  onClick={() => setHue(v)}
                />
              )}
            </For>
          </div>
          <div class="shape-picker">
            <For each={Array.from({ length: 12 }, (_, i) => i)}>
              {(v) => (
                <button
                  type="button"
                  aria-label={`Avatar shape ${v + 1}`}
                  aria-pressed={shape() === v}
                  onClick={() => setShape(v)}
                >
                  <Avatar hue={hue()} shape={v} size="var(--size-25px)" />
                </button>
              )}
            </For>
          </div>
        </Show>
        <Field label={tr('mdcd1d5223f73')}>
          <input
            required
            maxlength={80}
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </Field>
        <Show when={editing}>
          <Field label={tr('m7e8cd2056da7')}>
            <input
              maxlength={200}
              value={title()}
              onInput={(e) => setTitle(e.currentTarget.value)}
            />
          </Field>
        </Show>
        <Field label={editing ? 'Description' : 'What should this agent help with?'}>
          <textarea
            rows={2}
            maxlength={32000}
            placeholder={tr('md35cbe64dfd1')}
            value={instructions()}
            onInput={(e) => setInstructions(e.currentTarget.value)}
          />
        </Field>
        <Show when={editing}>
          <h3 class="editor-group-label">{tr('m7e4d5c460c04')}</h3>
        </Show>
        <label class="editor-model">
          <span>{tr('m5e2c614c23f0')}</span>
          <select
            aria-label={tr('m5e2c614c23f0')}
            value={selection()}
            onChange={(e) => setSelection(e.currentTarget.value)}
          >
            <For each={providers()}>
              {(p) => (
                <optgroup label={p.name}>
                  <For each={p.models}>
                    {(m) => (
                      <option value={`${p.id}|${m}`}>
                        {p.name} / {m}
                      </option>
                    )}
                  </For>
                </optgroup>
              )}
            </For>
          </select>
        </label>
        <Show when={editing}>
          <For each={['Backup models', 'Chat color', 'Compact replies', 'Reply format']}>
            {(label) => (
              <button
                type="button"
                class="editor-link"
                disabled={label === 'Chat color'}
                title={
                  label === 'Chat color'
                    ? 'Visual-style changes are deferred; avatar color remains editable'
                    : undefined
                }
                onClick={() => {
                  if (label === 'Backup models') props.onPanel?.('Backup models');
                  else if (label === 'Compact replies')
                    void act('agent.update', {
                      id: props.agent!.id,
                      compactReplies: !snapshot()?.agents.find((a) => a.id === props.agent!.id)
                        ?.compactReplies,
                    });
                  else if (label === 'Reply format')
                    void act('agent.update', {
                      id: props.agent!.id,
                      replyFormat:
                        snapshot()?.agents.find((a) => a.id === props.agent!.id)?.replyFormat ===
                        'json'
                          ? 'text'
                          : 'json',
                    });
                }}
              >
                {label}
                <span>
                  {label === 'Chat color'
                    ? 'None'
                    : label === 'Reply format'
                      ? snapshot()?.agents.find((a) => a.id === props.agent!.id)?.replyFormat ||
                        'text'
                      : label === 'Compact replies'
                        ? snapshot()?.agents.find((a) => a.id === props.agent!.id)?.compactReplies
                          ? 'On'
                          : 'Off'
                        : 'Configure'}{' '}
                  <Icon name="right" size="var(--size-12px)" />
                </span>
              </button>
            )}
          </For>
        </Show>
        <Show when={!editing}>
          <footer>
            <button class="primary" disabled={busy() || !name().trim()}>
              {busy() ? 'Saving…' : editing ? 'Save changes' : 'Create agent'}
            </button>
          </footer>
        </Show>
        <Show when={editing}>
          <h3 class="editor-group-label">{tr('m949711f21744')}</h3>
          <For
            each={[
              'Instructions',
              'Memories',
              'Skills',
              'Files',
              'Tables',
              'Routines',
              'Usage',
              'Apps',
              'Permissions',
              'Folders',
              'Advanced',
            ]}
          >
            {(label) => (
              <>
                <Show when={label === 'Routines' || label === 'Permissions'}>
                  <h3 class="editor-group-label">{label === 'Routines' ? 'Does' : 'Rules'}</h3>
                </Show>
                <button
                  type="button"
                  class="editor-link"
                  disabled={!props.onPanel}
                  onClick={() => props.onPanel?.(label)}
                >
                  <span class="editor-link-name">
                    <Icon
                      name={
                        label === 'Skills'
                          ? 'market'
                          : label === 'Files' || label === 'Folders'
                            ? 'folder'
                            : label === 'Routines'
                              ? 'calendar'
                              : label === 'Usage'
                                ? 'usage'
                                : label === 'Advanced'
                                  ? 'sliders'
                                  : label === 'Permissions'
                                    ? 'shield'
                                    : 'file'
                      }
                      size="var(--size-15px)"
                    />
                    {label}
                  </span>
                  <Icon name="right" size="var(--size-12px)" />
                </button>
              </>
            )}
          </For>
        </Show>
      </form>
      <Show when={!editing}>
        <div class="agent-suggestions">
          <span>{tr('m16c1d601fc66')}</span>
          <div>
            <For
              each={
                [
                  ['Inbox Helper', 'Drafts replies and keeps follow-ups from slipping.', 325, 4],
                  ['Trip Planner', 'Compares options and builds practical itineraries.', 195, 2],
                  [
                    'Personal Organizer',
                    'Turns notes, errands, and tasks into a simple plan.',
                    45,
                    3,
                  ],
                  [
                    'Shopping Scout',
                    'Compares products, prices, and reviews before I buy.',
                    150,
                    1,
                  ],
                ] as const
              }
            >
              {([n, d, h, s]) => (
                <button
                  onClick={() => {
                    setName(n);
                    setInstructions(d);
                    setHue(h);
                    setShape(s);
                  }}
                >
                  <Avatar hue={h} shape={s} size="var(--size-34px)" />
                  <span>
                    <strong>{n}</strong>
                    <small>{d}</small>
                  </span>
                </button>
              )}
            </For>
          </div>
        </div>
      </Show>
    </section>
  );
}
