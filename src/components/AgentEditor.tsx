import { label as displayLabel } from '../i18n';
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
  const [effort, setEffort] = createSignal(props.agent?.effort || 'default');
  const [avatarStyle, setAvatarStyle] = createSignal(props.agent?.avatarStyle || 'enamel');
  const [avatarEyes, setAvatarEyes] = createSignal<number | null>(props.agent?.avatarEyes ?? null);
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
      avatarStyle: avatarStyle(),
      avatarEyes: avatarEyes(),
      provider,
      model,
      effort: effort(),
    });
  };
  createEffect(
    on(
      [name, title, instructions, hue, shape, selection, effort, avatarStyle, avatarEyes],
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
      avatarStyle: avatarStyle(),
      avatarEyes: avatarEyes(),
      provider,
      model,
      effort: effort(),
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
      aria-label={editing ? tr('m41cd6b4ee879') : tr('m98a23e6db343')}
    >
      <header class="editor-title">
        <span>
          <Icon name="bot" size="var(--size-14px)" />
          {editing ? tr('m41cd6b4ee879') : tr('m98a23e6db343')}
        </span>
        <button aria-label={tr('m19766ed6ccb2')} onClick={props.onClose}>
          {editing ? <Icon name="close" size="var(--size-14px)" /> : tr('m19766ed6ccb2')}
        </button>
      </header>
      <form onSubmit={save}>
        <div
          class="avatar-editor"
          onClick={() => setFaces(!faces())}
          role={editing ? 'button' : undefined}
          tabindex={editing ? 0 : undefined}
          aria-label={editing ? tr('m732392eed462') : undefined}
          onKeyDown={(e) => {
            if (editing && (e.key === 'Enter' || e.key === ' ')) setFaces(!faces());
          }}
        >
          <Avatar
            eyes={avatarEyes()}
            finish={avatarStyle()}
            id={props.agent?.id}
            hue={hue()}
            shape={shape()}
            size="var(--size-64px)"
          />
        </div>
        <Show when={!editing || faces()}>
          <div class="swatches">
            <For each={colors}>
              {(v, i) => (
                <button
                  type="button"
                  aria-label={tr('m126014497cf3', { v0: v, v1: i() })}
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
          <Field label={tr('m29f25b7b3e91')}>
            <select
              value={avatarStyle()}
              onChange={(e) =>
                setAvatarStyle(e.currentTarget.value as 'enamel' | 'outline' | 'soft')
              }
            >
              <option value="enamel">{tr('m7c5f3406ba65')}</option>
              <option value="outline">{tr('meabbf3abaf8d')}</option>
              <option value="soft">{tr('m5964d4672956')}</option>
            </select>
          </Field>
          <Field label={tr('m7bbf6ee72fcd')}>
            <select
              value={avatarEyes() ?? 'auto'}
              onChange={(e) =>
                setAvatarEyes(
                  e.currentTarget.value === 'auto' ? null : Number(e.currentTarget.value),
                )
              }
            >
              <option value="auto">{tr('m4f4c3cc61829')}</option>
              <option value="0">{tr('mdc95f33b5876')}</option>
              <option value="1">{tr('md598026a9cbc')}</option>
              <option value="2">{tr('m7311a75f01cf')}</option>
            </select>
          </Field>
          <div class="shape-picker">
            <button
              type="button"
              onClick={() => {
                setHue(Math.floor(Math.random() * 360));
                setShape(Math.floor(Math.random() * 12));
                setAvatarEyes(Math.floor(Math.random() * 3));
              }}
            >
              {tr('m6ae898f3b1d6')}
            </button>
            <button
              type="button"
              disabled={
                hue() === 260 &&
                shape() === 0 &&
                avatarEyes() === null &&
                avatarStyle() === 'enamel'
              }
              title={
                hue() === 260 &&
                shape() === 0 &&
                avatarEyes() === null &&
                avatarStyle() === 'enamel'
                  ? tr('me7a2f2d9cef9')
                  : undefined
              }
              onClick={() => {
                setHue(260);
                setShape(0);
                setAvatarEyes(null);
                setAvatarStyle('enamel');
              }}
            >
              {tr('m6cc9c5fc2881')}
            </button>
          </div>
          <div class="shape-picker">
            <For each={Array.from({ length: 12 }, (_, i) => i)}>
              {(v) => (
                <button
                  type="button"
                  aria-label={tr('m21a7adaf2772', { v0: v + 1 })}
                  aria-pressed={shape() === v}
                  onClick={() => setShape(v)}
                >
                  <Avatar
                    eyes={avatarEyes()}
                    finish={avatarStyle()}
                    id={props.agent?.id}
                    hue={hue()}
                    shape={v}
                    size="var(--size-25px)"
                  />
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
        <Field label={editing ? tr('m526e0087cc3f') : tr('mf4fc8a3b2249')}>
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
        <Field label={tr('m3236aeec43e5')}>
          <select
            value={effort()}
            onChange={(e) =>
              setEffort(e.currentTarget.value as 'default' | 'low' | 'medium' | 'high')
            }
          >
            <For each={['default', 'low', 'medium', 'high']}>
              {(value) => <option value={value}>{displayLabel(value)}</option>}
            </For>
          </select>
        </Field>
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
                title={label === 'Chat color' ? tr('m6ccabfae3995') : undefined}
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
                {displayLabel(label)}
                <span>
                  {label === 'Chat color'
                    ? tr('mdc937b598926')
                    : label === 'Reply format'
                      ? snapshot()?.agents.find((a) => a.id === props.agent!.id)?.replyFormat ||
                        tr('m982d9e3eb996')
                      : label === 'Compact replies'
                        ? snapshot()?.agents.find((a) => a.id === props.agent!.id)?.compactReplies
                          ? tr('m130011756125')
                          : tr('mca7981b46ecf')
                        : tr('m6defafa2caa6')}{' '}
                  <Icon name="right" size="var(--size-12px)" />
                </span>
              </button>
            )}
          </For>
        </Show>
        <Show when={!editing}>
          <footer>
            <button class="primary" disabled={busy() || !name().trim()}>
              {busy() ? tr('m23e39291d613') : editing ? tr('mdd0ae7a5cbcf') : tr('m14de4863d7d4')}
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
                  <h3 class="editor-group-label">
                    {label === 'Routines' ? tr('mc3c25857485f') : tr('m4228aeb07c41')}
                  </h3>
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
                    {displayLabel(label)}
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
                    <strong>{displayLabel(n)}</strong>
                    <small>{displayLabel(d)}</small>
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
