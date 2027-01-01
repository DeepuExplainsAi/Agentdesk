import ModelPicker from './ModelPicker';
import { label as displayLabel } from '../i18n';
import { t as tr } from '../i18n';
import { createSignal, createEffect, createResource, on, onCleanup, For, Show } from 'solid-js';
import type { Agent, ChatColor } from '../../shared/types';
import { act, snapshot, notify, command } from '../api';
import Avatar from './Avatar';
import Icon from './Icon';
import { Field, Toggle } from './UI';
const colors = [260, 0, 24, 45, 85, 150, 173, 195, 215, 235, 275, 305, 330, 350, 28, 48, 210, 0];
// Draft fallback: the agent record is the primary store (SQLite, agents table). A form whose save
// failed is kept here, per agent, so that closing it for a menu loses no text.
const draftKey = (id: string) => `agentdesk:editor-draft:${id}`;
function readDraft(id: string): Partial<Agent> | null {
  try {
    const raw = localStorage.getItem(draftKey(id));
    return raw ? (JSON.parse(raw) as Partial<Agent>) : null;
  } catch {
    return null;
  }
}
function writeDraft(id: string, fields: object) {
  try {
    localStorage.setItem(draftKey(id), JSON.stringify(fields));
  } catch {
    // Storage full or disabled: the save error stays visible in the form.
  }
}
function clearDraft(id: string) {
  try {
    localStorage.removeItem(draftKey(id));
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}
export default function AgentEditor(props: {
  agent?: Agent;
  onClose: () => void;
  onCreated: (id: string) => void;
  onPanel?: (name: string) => void;
  /** Gives the menu rule a way to save this form and close it before a menu opens over it. */
  registerFlush?: (flush: (() => Promise<void>) | undefined) => void;
}) {
  const editing = !!props.agent?.id;
  // A draft is the text of a form whose last save failed, kept in this browser until a save succeeds.
  const draft = editing ? readDraft(props.agent!.id) : null;
  const seed: Partial<Agent> = { ...props.agent, ...(draft ?? {}) };
  const [effort, setEffort] = createSignal(seed.effort || 'default');
  const [avatarStyle, setAvatarStyle] = createSignal(seed.avatarStyle || 'enamel');
  const [avatarEyes, setAvatarEyes] = createSignal<number | null>(seed.avatarEyes ?? null);
  const [faces, setFaces] = createSignal(false);
  const [name, setName] = createSignal(seed.name || 'New agent');
  const [title, setTitle] = createSignal(seed.title || '');
  const [instructions, setInstructions] = createSignal(seed.instructions || '');
  const [hue, setHue] = createSignal(seed.hue ?? 260);
  const [shape, setShape] = createSignal(seed.shape ?? 0);
  const defaultProvider = () =>
    snapshot()?.providers.find((p) => p.environmentManaged && p.enabled);
  const [selection, setSelection] = createSignal(
    JSON.stringify([
      seed.provider || defaultProvider()?.id || 'demo',
      seed.model || defaultProvider()?.models[0] || 'demo-v1',
    ]),
  );
  const [modelPicker, setModelPicker] = createSignal(false);
  const [chatColor, setChatColor] = createSignal<ChatColor>(seed.chatColor || 'inherit');
  const [windowTokens, setWindowTokens] = createSignal(seed.contextWindow ?? 16000);
  const [voiceEnabled, setVoiceEnabled] = createSignal(seed.voiceEnabled !== false);
  const [spokenReplies, setSpokenReplies] = createSignal(!!seed.spokenReplies);
  const [saveState, setSaveState] = createSignal<'saved' | 'saving' | 'error'>('saved');
  const [busy, setBusy] = createSignal(false);
  const providers = () => snapshot()?.providers.filter((p) => p.enabled) || [];
  const [collections, { refetch: refreshCollections }] = createResource(
    () => props.agent?.id,
    async (agentId) => {
      const read = async (name: string) => {
        try {
          return await command<{ name: string; size?: number }[]>(name, { agentId });
        } catch {
          return undefined;
        }
      };
      const [files, tables] = await Promise.all([read('library.list'), read('table.list')]);
      return { files, tables };
    },
  );
  const collectionRows = (label: string): string[] | undefined => {
    const id = props.agent?.id;
    if (label === 'Instructions') return instructions().trim() ? [tr('ma54ff182c7e8')] : [];
    if (label === 'Memories')
      return snapshot()
        ?.memories.filter((row) => row.agentId === id)
        .map((row) => row.text.slice(0, 100));
    if (label === 'Skills')
      return snapshot()
        ?.skills.filter((row) => row.agentIds.includes(id || ''))
        .map((row) => row.name);
    if (label === 'Routines')
      return snapshot()
        ?.routines.filter((row) => row.agentId === id)
        .map((row) => row.name);
    if (label === 'Files') return collections()?.files?.map((row) => row.name);
    if (label === 'Tables') return collections()?.tables?.map((row) => row.name);
    return undefined;
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  let dirty = false;
  let revision = 0;
  let queuedRevision = -1;
  let inFlight = false;
  let saving: Promise<boolean> = Promise.resolve(true);
  const fields = () => {
    const [provider, model] = JSON.parse(selection()) as [string, string];
    return {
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
      chatColor: chatColor(),
      voiceEnabled: voiceEnabled(),
      spokenReplies: spokenReplies(),
      // Sent only when changed, so an agent that never set a budget keeps the effective default.
      ...(windowTokens() !== (props.agent?.contextWindow ?? 16000)
        ? { contextWindow: windowTokens() }
        : {}),
    };
  };
  const persist = (): Promise<boolean> => {
    if (!editing) return Promise.resolve(true);
    clearTimeout(timer);
    if (inFlight && queuedRevision === revision) return saving;
    const version = revision;
    const input = { id: props.agent!.id, ...fields() };
    queuedRevision = version;
    inFlight = true;
    setSaveState('saving');
    saving = saving
      .catch(() => false)
      .then(async () => {
        const result = await act('agent.update', input);
        if (result) clearDraft(props.agent!.id);
        if (version === revision) {
          dirty = !result;
          setSaveState(result ? 'saved' : 'error');
        }
        return !!result;
      })
      .finally(() => {
        if (queuedRevision === version) inFlight = false;
      });
    return saving;
  };
  const close = async () => {
    if (!dirty || (await persist())) props.onClose();
  };
  createEffect(
    on(
      [
        name,
        title,
        instructions,
        hue,
        shape,
        selection,
        effort,
        avatarStyle,
        avatarEyes,
        chatColor,
        voiceEnabled,
        spokenReplies,
        windowTokens,
      ],
      () => {
        if (!editing) return;
        revision++;
        dirty = true;
        clearTimeout(timer);
        timer = setTimeout(() => void persist(), 400);
      },
      { defer: true },
    ),
  );
  // Save-then-close for a menu opened over this editor: keep the text (server, or the local draft
  // if the save fails), then close, so the menu is never covered. Resolves once the editor is closed.
  const flush = async () => {
    clearTimeout(timer);
    if (editing && (dirty || saveState() !== 'saved')) {
      const ok = await persist();
      if (!ok) writeDraft(props.agent!.id, fields());
    }
    props.onClose();
  };
  props.registerFlush?.(flush);
  onCleanup(() => {
    props.registerFlush?.(undefined);
    clearTimeout(timer);
    if (dirty) void persist();
  });
  if (draft) {
    dirty = true;
    void persist();
  }
  async function save(e: SubmitEvent) {
    e.preventDefault();
    if (editing) {
      await persist();
      return;
    }
    setBusy(true);
    const a = await act<Agent>('agent.create', fields());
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
        <button aria-label={tr('m19766ed6ccb2')} onClick={() => void close()}>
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
              onClick={() => {
                setHue(260);
                setShape(0);
                setAvatarEyes(null);
                setAvatarStyle('enamel');
              }}
            >
              {tr('m6cc9c5fc2881')}
            </button>
            <Show
              when={
                hue() === 260 &&
                shape() === 0 &&
                avatarEyes() === null &&
                avatarStyle() === 'enamel'
              }
            >
              <span class="soon-reason">{tr('me7a2f2d9cef9')}</span>
            </Show>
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
            <Show
              when={
                !providers().some((provider) =>
                  provider.models.some(
                    (model) => JSON.stringify([provider.id, model]) === selection(),
                  ),
                )
              }
            >
              <option value={selection()} selected disabled>
                {JSON.parse(selection())[1]} — {displayLabel('Unavailable')}
              </option>
            </Show>
            <For each={providers()}>
              {(p) => (
                <optgroup label={p.name}>
                  <For each={p.models}>
                    {(m) => (
                      <option
                        value={JSON.stringify([p.id, m])}
                        selected={selection() === JSON.stringify([p.id, m])}
                      >
                        {p.name} / {m}
                      </option>
                    )}
                  </For>
                </optgroup>
              )}
            </For>
          </select>
        </label>
        <button type="button" class="editor-link" onClick={() => setModelPicker(true)}>
          {tr('r16BrowseModels')}
        </button>
        <Show when={editing}>
          <p role="status">
            {saveState() === 'saving'
              ? tr('r16AgentSaving')
              : saveState() === 'error'
                ? tr('r16AgentSaveFailed')
                : tr('r16AgentSaved')}
          </p>
          <Show when={saveState() === 'error'}>
            <button type="button" onClick={() => void persist()}>
              {tr('r16RetrySave')}
            </button>
          </Show>
          <Field label={tr('m818aab536221')}>
            <input
              type="number"
              min="1024"
              max="1000000"
              value={windowTokens()}
              onInput={(e) => setWindowTokens(+e.currentTarget.value)}
            />
          </Field>
          <Field label={displayLabel('Chat color')}>
            <select
              value={chatColor()}
              onChange={(event) => setChatColor(event.currentTarget.value as ChatColor)}
            >
              <For each={['inherit', 'mint', 'amber', 'rose', 'sky', 'violet'] as const}>
                {(color) => (
                  <option value={color}>
                    {tr(('r16Color' + color) as Parameters<typeof tr>[0])}
                  </option>
                )}
              </For>
            </select>
          </Field>
          <div class="setting-row">
            <span>{tr('m399d0f64b210')}</span>
            <Toggle label={tr('m399d0f64b210')} value={voiceEnabled()} onChange={setVoiceEnabled} />
          </div>
          <div class="setting-row">
            <span>{tr('r16SpokenReplies')}</span>
            <Toggle
              label={tr('r16SpokenReplies')}
              value={spokenReplies()}
              onChange={setSpokenReplies}
            />
          </div>
          <p>{tr('mcb6ac8020e2a')}</p>
        </Show>
        <Show when={editing}>
          <For each={['Backup models', 'Compact replies', 'Reply format']}>
            {(label) => (
              <button
                type="button"
                class="editor-link"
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
                  {label === 'Reply format'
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
          <Show when={collections() && (!collections()?.files || !collections()?.tables)}>
            <p role="alert">{tr('r14StatusFailed')}</p>
            <button type="button" onClick={() => void refreshCollections()}>
              {tr('m942087cc2d41')}
            </button>
          </Show>
          <For each={['Instructions', 'Memories', 'Skills', 'Files', 'Tables', 'Routines']}>
            {(label) => (
              <details class="agent-collection">
                <summary>
                  {displayLabel(label)}{' '}
                  <span class="badge">{collectionRows(label)?.length ?? '—'}</span>
                  <Show when={label === 'Files' && collections()?.files}>
                    <span class="badge">
                      {new Intl.NumberFormat(undefined, {
                        style: 'unit',
                        unit: 'byte',
                        unitDisplay: 'short',
                      }).format(
                        collections()!.files!.reduce((sum, file) => sum + (file.size || 0), 0),
                      )}
                    </span>
                  </Show>
                </summary>
                <ul>
                  <For each={collectionRows(label)?.slice(0, 5)}>{(name) => <li>{name}</li>}</For>
                </ul>
                <button
                  type="button"
                  class="editor-link"
                  disabled={!props.onPanel}
                  onClick={() => props.onPanel?.(label)}
                >
                  {displayLabel(label)}
                  <Icon name="right" size="var(--size-12px)" />
                </button>
              </details>
            )}
          </For>
          <For each={['Usage', 'Apps', 'Permissions', 'Folders', 'Advanced']}>
            {(label) => (
              <button
                type="button"
                class="editor-link"
                disabled={!props.onPanel}
                onClick={() => props.onPanel?.(label)}
              >
                <span class="editor-link-name">{displayLabel(label)}</span>
                <Icon name="right" size="var(--size-12px)" />
              </button>
            )}
          </For>
        </Show>
      </form>
      <Show when={modelPicker()}>
        <ModelPicker
          providers={snapshot()?.providers || []}
          value={{
            provider: JSON.parse(selection())[0],
            model: JSON.parse(selection())[1],
            effort: effort(),
          }}
          onClose={() => setModelPicker(false)}
          onSelect={async (choice) => {
            setSelection(JSON.stringify([choice.provider, choice.model]));
            setEffort(choice.effort);
            return !editing || (await persist());
          }}
        />
      </Show>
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
