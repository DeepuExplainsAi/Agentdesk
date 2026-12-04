import { t as tr } from '../i18n';
import { VoiceLoop } from './WebVoice';
import { AgentDepth, ActivityCards } from './Depth';
import { identity } from '../api';
import { startBrowserDictation, speakBrowserText } from '../browser-voice';
import {
  createSignal,
  createMemo,
  createEffect,
  onMount,
  on,
  For,
  Show,
  onCleanup,
} from 'solid-js';
import type { Agent, Message } from '../../shared/types';
import { snapshot, act, notify, command } from '../api';
import Avatar from './Avatar';
import Icon from './Icon';
import { IconButton, Badge, Empty } from './UI';
export default function Conversation(props: {
  agent: Agent;
  conversationId?: string;
  title?: string;
  onEdit: () => void;
  settingsOpen?: boolean;
  onPanel: (name: string) => void;
  onAgent: (id: string) => void;
}) {
  const [voiceOpen, setVoiceOpen] = createSignal(false);
  const [depthOpen, setDepthOpen] = createSignal(false);
  let stopDictation: (() => void) | undefined;
  let stopSpeech: (() => void) | undefined;
  onCleanup(() => {
    stopDictation?.();
    stopSpeech?.();
  });
  const dictate = () => {
    stopDictation?.();
    stopDictation = startBrowserDictation(
      (text) => setDraft((d) => d + (d ? ' ' : '') + text),
      notify,
    );
  };
  const [draft, setDraft] = createSignal('');
  const [query, setQuery] = createSignal('');
  const [searchResults, setSearchResults] = createSignal<Message[] | undefined>();
  const [searching, setSearching] = createSignal(false);
  const [pinned, setPinned] = createSignal(false);
  const [reply, setReply] = createSignal<Message>();
  const [attachments, setAttachments] = createSignal<
    { name: string; size: number; content: string }[]
  >([]);
  const [sending, setSending] = createSignal(false);
  const [editing, setEditing] = createSignal('');
  const [editText, setEditText] = createSignal('');
  const [messageMenu, setMessageMenu] = createSignal('');
  const [exchangeOpen, setExchangeOpen] = createSignal(false);
  const exchanges = () =>
    snapshot()?.deliveries.filter(
      (m) =>
        m.sender &&
        snapshot()?.agents.some((a) => a.id === m.sender) &&
        (m.agentId === props.agent.id || m.sender === props.agent.id),
    ) || [];
  const [addMenu, setAddMenu] = createSignal(false);
  const [mention, setMention] = createSignal(false);
  const [modelMenu, setModelMenu] = createSignal(false);
  const [modelProvider, setModelProvider] = createSignal(props.agent.provider);
  const [modelSearch, setModelSearch] = createSignal('');
  onMount(() => {
    const close = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearching(true);
        queueMicrotask(() =>
          document.querySelector<HTMLInputElement>('.message-search input')?.focus(),
        );
      }
      if (e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        input?.focus();
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        void act('thread.create', { agentId: props.agent.id, name: 'New thread' }).then((t) => {
          if (t) props.onPanel('thread:' + t.id);
        });
      }
      if (e.key === 'Escape') {
        setModelMenu(false);
        setAddMenu(false);
        setMessageMenu('');
      }
    };
    document.addEventListener('keydown', close);
    onCleanup(() => document.removeEventListener('keydown', close));
  });
  let scroll!: HTMLDivElement;
  let input!: HTMLTextAreaElement;
  let file!: HTMLInputElement;
  let nearBottom = true;
  const searchAgentId = createMemo(() => props.agent.id);
  const cid = createMemo(() => props.conversationId || props.agent.id);
  const messages = createMemo(
    () =>
      (query() ? searchResults() || [] : snapshot()?.messages)?.filter(
        (m) =>
          m.conversationId === cid() &&
          (!query() || m.text.toLowerCase().includes(query().toLowerCase())),
      ) || [],
  );
  createEffect(() => {
    const q = query().trim(),
      conversationId = cid(),
      agentId = searchAgentId();
    let active = true;
    setSearchResults(undefined);
    if (!q) return;
    const timer = setTimeout(() => {
      void command('message.search', { agentId, conversationId, query: q })
        .then((rows) => {
          if (active) setSearchResults(rows);
        })
        .catch(() => {
          if (active) notify('Search failed. Try again.');
        });
    }, 180);
    onCleanup(() => {
      active = false;
      clearTimeout(timer);
    });
  });
  const queue = createMemo(
    () =>
      snapshot()?.deliveries.filter(
        (d) => d.conversationId === cid() && ['queued', 'held'].includes(d.status),
      ) || [],
  );
  const working = () =>
    snapshot()?.deliveries.some((d) => d.conversationId === cid() && d.status === 'running');
  createEffect(
    on(cid, () => {
      setDraft('');
      setReply(undefined);
      setAttachments([]);
      setQuery('');
      setPinned(false);
      setMessageMenu('');
      setExchangeOpen(false);
      nearBottom = true;
    }),
  );
  createEffect(() => {
    messages();
    working();
    if (nearBottom)
      queueMicrotask(() => scroll?.scrollTo({ top: scroll.scrollHeight, behavior: 'instant' }));
  });
  async function send(e?: Event) {
    e?.preventDefault();
    if (!draft().trim() || sending()) return;
    const text = draft();
    setSending(true);
    try {
      await command('message.send', {
        agentId: props.agent.id,
        conversationId: cid(),
        clientMessageId: crypto.randomUUID(),
        text,
        replyTo: reply()?.id,
        attachments: attachments(),
      });
      setDraft('');
      setAttachments([]);
      setReply(undefined);
      nearBottom = true;
      input?.focus();
    } catch (e: any) {
      notify(e.message);
    } finally {
      setSending(false);
    }
  }
  async function attach(files: FileList | null) {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (f.size > 1000000 || attachments().length >= 5) {
        notify('Up to 5 attachments, 1 MB each.');
        continue;
      }
      const content = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = reject;
        r.readAsDataURL(f);
      });
      setAttachments((v) => [...v, { name: f.name, size: f.size, content }]);
    }
    file.value = '';
  }
  async function editQueue(id: string, text: string) {
    if (editing()) await act('queue.update', { id: editing(), hold: false });
    await act('queue.update', { id, hold: true });
    setEditing(id);
    setEditText(text);
  }
  onCleanup(() => {
    if (editing()) void command('queue.update', { id: editing(), hold: false });
  });
  const time = (t: number) =>
    new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify('Copied to clipboard');
    } catch {
      notify('Clipboard is not available in this browser.');
    }
  };
  return (
    <div class="conversation">
      <header class="conversation-header">
        <button class="agent-title" aria-expanded={!!props.settingsOpen} onClick={props.onEdit}>
          <Avatar hue={props.agent.hue} shape={props.agent.shape} size="var(--size-37px)" />
          <span>
            <strong>
              {props.title || props.agent.name}
              <Icon name="down" size="var(--size-12px)" />
            </strong>
            <small>
              {props.title ? `Led by ${props.agent.name}` : props.agent.title || 'Your AI teammate'}
            </small>
          </span>
        </button>
        <div class="conversation-tools">
          <Show when={['owner', 'admin'].includes(identity()?.role || '')}>
            <IconButton
              icon="sparkles"
              label={tr('m98d395c5face')}
              onClick={() => setDepthOpen(true)}
            />
          </Show>
          <Show when={snapshot()?.channels.some((c) => c.id === cid())}>
            <button
              class="subtle small"
              onClick={() =>
                void act('channel.summarize', { id: cid(), clientMessageId: crypto.randomUUID() })
              }
            >
              {tr('m286b222c35d9')}
            </button>
          </Show>
          <Badge tone={working() ? 'orange' : 'green'}>{working() ? 'Working' : 'Ready'}</Badge>
          <button
            class="model-picker"
            aria-label={tr('mf6e05dcfcfa8')}
            onClick={() => {
              setAddMenu(false);
              setModelMenu(!modelMenu());
            }}
          >
            <Icon name="sparkles" size="var(--size-14px)" />
            {props.agent.model}
            <Icon name="down" size="var(--size-12px)" />
          </button>
          <IconButton
            icon="pin"
            label={tr('m4c0dbc8c95f6')}
            active={pinned()}
            onClick={() => setPinned(!pinned())}
          />
          <IconButton
            icon="search"
            label={tr('mddf0602b21a7')}
            active={searching()}
            onClick={() => {
              setSearching(!searching());
              setQuery('');
            }}
          />
          <IconButton
            icon="panel"
            label={tr('m22ce859a543e')}
            onClick={() => props.onPanel('Launcher')}
          />
        </div>
      </header>
      <Show when={pinned()}>
        <section class="pinned-popover" role="region" aria-label={tr('m4c0dbc8c95f6')}>
          <header>
            {tr('m4c0dbc8c95f6')}
            <IconButton icon="close" label={tr('m633d86f4c82e')} onClick={() => setPinned(false)} />
          </header>
          <For
            each={snapshot()?.messages.filter((m) => m.conversationId === cid() && m.pinned)}
            fallback={
              <div class="pins-empty">
                <Icon name="pin" size="var(--size-20px)" />
                <strong>{tr('mb8bcc721e4b3')}</strong>
                <p>
                  {tr('m3a963ee16379')}
                  <br />
                  {tr('m59645a963238')}
                </p>
              </div>
            }
          >
            {(m) => (
              <div class="pin-entry">
                <button
                  onClick={() => {
                    setPinned(false);
                    setQuery('');
                    requestAnimationFrame(() =>
                      document
                        .getElementById('message-' + m.id)
                        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
                    );
                  }}
                >
                  <small>
                    {time(m.createdAt)} · {m.role}
                  </small>
                  <span>{m.text.slice(0, 250)}</span>
                </button>
                <IconButton
                  icon="pin"
                  label={tr('mf264a2a1d9b5')}
                  onClick={() => void act('message.pin', { id: m.id, pinned: false })}
                />
              </div>
            )}
          </For>
        </section>
      </Show>
      <Show when={modelMenu()}>
        <div class="dropdown conversation-model-menu">
          <nav aria-label={tr('mfbdc457db218')}>
            <For each={snapshot()?.providers}>
              {(p) => (
                <button
                  aria-label={`Browse ${p.name} models`}
                  aria-pressed={modelProvider() === p.id}
                  onClick={() => setModelProvider(p.id)}
                  title={p.enabled ? p.name : p.name + ' · Not configured'}
                >
                  <Icon name={p.kind === 'demo' ? 'sparkles' : 'globe'} size="var(--size-19px)" />
                </button>
              )}
            </For>
          </nav>
          <div class="model-menu-body">
            <strong>
              {snapshot()?.providers.find((p) => p.id === modelProvider())?.name ||
                'Choose provider'}
            </strong>
            <small>
              {snapshot()?.providers.find((p) => p.id === modelProvider())?.enabled
                ? 'Available models'
                : 'Not configured · Add credentials locally'}
            </small>
            <input
              aria-label={tr('m10421935232f')}
              placeholder={tr('m10421935232f')}
              value={modelSearch()}
              onInput={(e) => setModelSearch(e.currentTarget.value)}
            />
            <div class="model-options">
              <For each={snapshot()?.providers.filter((p) => p.id === modelProvider())}>
                {(p) => (
                  <For
                    each={p.models.filter((m) =>
                      m.toLowerCase().includes(modelSearch().toLowerCase()),
                    )}
                    fallback={<p>{tr('m9fa9b723a907')}</p>}
                  >
                    {(m) => (
                      <button
                        disabled={!p.enabled}
                        aria-pressed={props.agent.provider === p.id && props.agent.model === m}
                        onClick={async () => {
                          if (
                            await act('agent.update', {
                              id: props.agent.id,
                              provider: p.id,
                              model: m,
                            })
                          )
                            setModelMenu(false);
                        }}
                      >
                        <Icon
                          name={
                            props.agent.provider === p.id && props.agent.model === m
                              ? 'check'
                              : 'circle'
                          }
                          size="var(--size-15px)"
                        />
                        {m}
                      </button>
                    )}
                  </For>
                )}
              </For>
            </div>
            <footer>{tr('m9a1d3b9ddaaa')}</footer>
            <button class="text-button" onClick={() => setModelMenu(false)}>
              {tr('mecfead68c5db')}
            </button>
          </div>
        </div>
      </Show>
      <div class="thread-strip">
        <button
          classList={{ active: !props.conversationId || props.conversationId === props.agent.id }}
          onClick={() => props.onAgent(props.agent.id)}
        >
          <Icon name="chat" size="var(--size-12px)" />
          {tr('m1a8c511dd27e')}
        </button>
        <For each={snapshot()?.threads.filter((t) => t.agentId === props.agent.id && !t.archived)}>
          {(t) => (
            <button
              classList={{ active: cid() === t.id }}
              onClick={() => props.onPanel('thread:' + t.id)}
            >
              <Icon name="branch" size="var(--size-12px)" />
              {t.name}
            </button>
          )}
        </For>
        <IconButton
          icon="plus"
          label={tr('m73d023a30e4e')}
          onClick={async () => {
            const t = await act('thread.create', { agentId: props.agent.id, name: 'New thread' });
            if (t) props.onPanel('thread:' + t.id);
          }}
        />
      </div>
      <Show when={searching()}>
        <label class="message-search">
          <Icon name="search" size="var(--size-15px)" />
          <input
            autofocus
            placeholder={tr('mddf0602b21a7')}
            aria-label={tr('mddf0602b21a7')}
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
          <small>
            {messages().length}
            {tr('ma54084383e3c')}
          </small>
          <IconButton
            icon="close"
            label={tr('mb4a727bc9358')}
            onClick={() => {
              setSearching(false);
              setQuery('');
            }}
          />
        </label>
      </Show>
      <div
        class="timeline"
        ref={scroll}
        onScroll={() => {
          nearBottom = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 100;
        }}
      >
        <Show
          when={messages().length}
          fallback={
            <Empty
              icon={pinned() ? 'pin' : 'chat'}
              title={
                pinned()
                  ? 'No pinned messages'
                  : query()
                    ? 'No messages match'
                    : `A fresh start with ${props.agent.name}`
              }
              description={
                pinned()
                  ? 'Pin an important message to keep it close.'
                  : query()
                    ? 'Try another search.'
                    : 'A question, a project, a half-formed idea. Start anywhere.'
              }
            >
              <Show when={!query() && !pinned()}>
                <div class="suggestion-chips">
                  <For
                    each={[
                      'What can we work on together?',
                      'Help me make a plan',
                      'Let’s explore an idea',
                    ]}
                  >
                    {(t) => (
                      <button
                        onClick={() => {
                          setDraft(t);
                          input.focus();
                        }}
                      >
                        {t}
                        <Icon name="arrow" size="var(--size-12px)" />
                      </button>
                    )}
                  </For>
                </div>
              </Show>
            </Empty>
          }
        >
          <div class="timeline-date">
            <span />
            {new Date(messages()[0]?.createdAt || Date.now()).toLocaleDateString([], {
              month: 'long',
              day: 'numeric',
            })}
            <span />
          </div>
          <For each={messages()}>
            {(m) => (
              <article id={`message-${m.id}`} class={`message ${m.role} ${m.status}`}>
                <Show when={m.role !== 'user'}>
                  <Avatar
                    hue={snapshot()?.agents.find((a) => a.id === m.agentId)?.hue ?? props.agent.hue}
                    shape={props.agent.shape}
                    size="var(--size-29px)"
                  />
                </Show>
                <div class="message-content">
                  <div class="message-meta">
                    <strong>
                      {m.role === 'user'
                        ? snapshot()?.settings.profileName || 'You'
                        : m.role === 'system'
                          ? 'AgentDesk'
                          : snapshot()?.agents.find((a) => a.id === m.agentId)?.name ||
                            'Former teammate'}
                    </strong>
                    <time>{time(m.createdAt)}</time>
                    <Show when={m.role === 'assistant' && m.provider === 'demo'}>
                      <span class="demo-label">{tr('m4ff006ca6b88')}</span>
                    </Show>
                    {m.pinned && <Icon name="pin" size="var(--size-10px)" />}
                  </div>
                  <Show when={m.replyTo}>
                    <div class="reply-reference">
                      <Icon name="back" size="var(--size-10px)" />
                      {snapshot()
                        ?.messages.find((v) => v.id === m.replyTo)
                        ?.text.slice(0, 100) || 'Original message'}
                    </div>
                  </Show>
                  <div
                    class="message-bubble"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setMessageMenu(m.id);
                    }}
                  >
                    <MessageText text={m.text} />
                    <Show when={m.status === 'streaming'}>
                      <span class="stream-cursor" />
                    </Show>
                    <Show when={m.status === 'stopped'}>
                      <small class="stopped-label">{tr('m349182551dbb')}</small>
                    </Show>
                    <Show when={m.status === 'error'}>
                      <small class="stopped-label">{tr('maeeb3d7e9216')}</small>
                      <Show when={m.deliveryId}>
                        <button
                          class="subtle small"
                          onClick={() =>
                            void act('delivery.retry', {
                              id: m.deliveryId,
                              clientMessageId: crypto.randomUUID(),
                            })
                          }
                        >
                          {tr('mdaadf19bf3f5')}
                        </button>
                      </Show>
                    </Show>
                    <For each={m.attachments}>
                      {(a) => (
                        <a class="attachment" href={a.content} download={a.name}>
                          <span class="attachment-icon">
                            <Icon name="file" size="var(--size-20px)" />
                          </span>
                          <span class="attachment-name">{a.name}</span>
                          <small>
                            {Math.ceil(a.size / 1024)}
                            {tr('m59281a6b2935')}
                          </small>
                        </a>
                      )}
                    </For>
                  </div>
                  <Show when={m.deliveryId}>
                    <details class="delivery-trace">
                      <summary aria-label={tr('m7bbc36905270')} role="button">
                        <Icon name="sliders" size="var(--size-12px)" />
                        {tr('m95d4bc6a944f')}{' '}
                        {snapshot()?.deliveries.find((d) => d.id === m.deliveryId)?.status ||
                          m.status}
                      </summary>
                      <div>
                        <For each={snapshot()?.deliveries.filter((d) => d.id === m.deliveryId)}>
                          {(d) => (
                            <>
                              <span>
                                <Icon name="clock" size="var(--size-12px)" />
                                {tr('m661ff40a07e0')}
                                {time(d.createdAt)}
                              </span>
                              <span>
                                <Icon name="sparkles" size="var(--size-12px)" />
                                {d.provider || m.provider || 'Pending provider'} ·{' '}
                                {d.model || m.model || 'Pending model'}
                              </span>
                              <span>
                                <Icon
                                  name={
                                    d.status === 'error'
                                      ? 'help'
                                      : d.status === 'running'
                                        ? 'circle'
                                        : 'check'
                                  }
                                  size="var(--size-12px)"
                                />
                                {d.status}
                              </span>
                              <Show when={d.error}>
                                <p role="alert">{d.error}</p>
                              </Show>
                            </>
                          )}
                        </For>
                        <small>{tr('m2e73b3d2c284')}</small>
                      </div>
                    </details>
                  </Show>
                  <Show when={m.reaction}>
                    <span class="badge">
                      {tr('m05fd47a0fc70')}
                      {m.reaction}
                    </span>
                  </Show>
                  <div class="message-actions">
                    <IconButton
                      icon="more"
                      label={tr('md1a0bd0f922c')}
                      onClick={() => setMessageMenu(messageMenu() === m.id ? '' : m.id)}
                    />
                    <Show when={messageMenu() === m.id}>
                      <div class="dropdown message-more-menu">
                        <button
                          onClick={() => {
                            setReply(m);
                            input.focus();
                            setMessageMenu('');
                          }}
                        >
                          <Icon name="back" size="var(--size-15px)" />
                          {tr('mc253f451bdd5')}
                        </button>
                        <button
                          onClick={() => {
                            void copy(m.text);
                            setMessageMenu('');
                          }}
                        >
                          <Icon name="copy" size="var(--size-15px)" />
                          {tr('m457efe538b25')}
                        </button>
                        <button
                          onClick={() => {
                            stopSpeech?.();
                            stopSpeech = speakBrowserText(m.text, notify);
                            setMessageMenu('');
                          }}
                        >
                          {tr('m479c182a4ff4')}
                        </button>
                        <button
                          onClick={() => {
                            stopSpeech?.();
                            notify('Browser speech stopped');
                            setMessageMenu('');
                          }}
                        >
                          {tr('m021f69c1c7d4')}
                        </button>
                        <For
                          each={
                            [
                              ['like', 'Like'],
                              ['heart', 'Heart'],
                              ['idea', 'Idea'],
                            ] as const
                          }
                        >
                          {([reaction, label]) => (
                            <button
                              onClick={() => {
                                void act('message.react', {
                                  id: m.id,
                                  reaction: m.reaction === reaction ? '' : reaction,
                                });
                                setMessageMenu('');
                              }}
                            >
                              {m.reaction === reaction ? 'Remove ' : ''}
                              {label}
                              {tr('m511639a4a9a2')}
                            </button>
                          )}
                        </For>
                        <button
                          onClick={() => {
                            void act('message.pin', { id: m.id, pinned: !m.pinned });
                            setMessageMenu('');
                          }}
                        >
                          <Icon name="pin" size="var(--size-15px)" />
                          {m.pinned ? 'Unpin' : 'Pin'}
                        </button>
                        <button
                          onClick={() => {
                            void act('agent.update', { id: props.agent.id, unread: true });
                            setMessageMenu('');
                          }}
                        >
                          <Icon name="read" size="var(--size-15px)" />
                          {tr('m54b4e3f28dc5')}
                        </button>
                      </div>
                    </Show>
                    <IconButton
                      icon="copy"
                      label={tr('m457efe538b25')}
                      onClick={() => copy(m.text)}
                    />
                    <IconButton
                      icon="back"
                      label={tr('m11dab6274664')}
                      onClick={() => {
                        setReply(m);
                        input.focus();
                      }}
                    />
                    <IconButton
                      icon="pin"
                      label={m.pinned ? 'Unpin message' : 'Pin message'}
                      active={m.pinned}
                      onClick={() => void act('message.pin', { id: m.id, pinned: !m.pinned })}
                    />
                    <IconButton
                      icon="branch"
                      label={tr('m35ed2154bc85')}
                      onClick={async () => {
                        const t = await act('thread.create', {
                          agentId: props.agent.id,
                          name: 'Branched conversation',
                          sourceMessageId: m.id,
                        });
                        if (t) props.onPanel('thread:' + t.id);
                      }}
                    />
                  </div>
                </div>
                <Show when={m.role === 'user'}>
                  <div class="user-avatar">
                    {(snapshot()?.settings.profileName || 'You').slice(0, 1)}
                  </div>
                </Show>
              </article>
            )}
          </For>
        </Show>
        <Show when={working() && !messages().some((m) => m.status === 'streaming')}>
          <div class="thinking-line">
            <span />
            <span />
            <span />
            {props.agent.name}
            {tr('mf23ee9ded252')}
          </div>
        </Show>
      </div>
      <Show when={depthOpen()}>
        <AgentDepth
          agentId={props.agent.id}
          conversationId={cid()}
          onClose={() => setDepthOpen(false)}
        />
      </Show>
      <Show when={voiceOpen()}>
        <VoiceLoop
          agentId={props.agent.id}
          conversationId={cid()}
          onClose={() => setVoiceOpen(false)}
        />
      </Show>
      <div class="composer-area">
        <ActivityCards agentId={props.agent.id} conversationId={cid()} />
        <small>
          {tr('m4e153bd3614a')}{' '}
          {Math.ceil(
            (snapshot()
              ?.messages.filter((m) => m.conversationId === cid() && !m.deletedAt)
              .reduce((n, m) => n + m.text.length, 0) || 0) / 4,
          )}{' '}
          / {props.agent.contextWindow || 16000}
          {tr('mc31b82337f51')}
        </small>
        <Show when={exchanges().length}>
          <section class="agent-exchanges">
            <button onClick={() => setExchangeOpen(!exchangeOpen())}>
              <Icon name="chat" size="var(--size-15px)" />
              {exchanges().length} {exchanges().length === 1 ? 'message' : 'messages'}
              {tr('mb30a0e2ee04f')}
              <Icon name="down" size="var(--size-14px)" />
            </button>
            <Show when={exchangeOpen()}>
              <For each={exchanges()}>
                {(m) => {
                  const other = () =>
                    snapshot()?.agents.find(
                      (a) => a.id === (m.sender === props.agent.id ? m.agentId : m.sender),
                    );
                  return (
                    <button onClick={() => other() && props.onAgent(other()!.id)}>
                      <Avatar hue={other()?.hue} shape={other()?.shape} size="var(--size-18px)" />
                      <strong>{other()?.name || 'Agent'}</strong>
                      <span>{m.text.slice(0, 80)}</span>
                      <small>{m.status}</small>
                    </button>
                  );
                }}
              </For>
            </Show>
          </section>
        </Show>
        <Show when={queue().length}>
          <div class="queue-list">
            <div class="queue-title">
              <Icon name="clock" size="var(--size-12px)" />
              {queue().length}
              {tr('md36be6494248')}
              <span>{tr('me43ee1dcf13b')}</span>
            </div>
            <For each={queue()}>
              {(d, i) => (
                <div class="queue-item">
                  <span>{i() + 1}</span>
                  <Show
                    when={editing() === d.id}
                    fallback={
                      <>
                        <p>{d.text}</p>
                        <IconButton
                          icon="up"
                          label={tr('m313af4d45746')}
                          disabled={i() === 0}
                          onClick={() =>
                            void act('queue.update', {
                              id: d.id,
                              queueOrder: queue()[i() - 1].queueOrder - 1,
                            })
                          }
                        />
                        <IconButton
                          icon="edit"
                          label={tr('m250ac6f7d30f')}
                          onClick={() => void editQueue(d.id, d.text)}
                        />
                        <IconButton
                          icon="trash"
                          label={tr('m1c99e5283577')}
                          onClick={() => void act('queue.delete', { id: d.id })}
                        />
                      </>
                    }
                  >
                    <input
                      aria-label={tr('m250ac6f7d30f')}
                      value={editText()}
                      onInput={(e) => setEditText(e.currentTarget.value)}
                    />
                    <button
                      class="text-button"
                      onClick={async () => {
                        await act('queue.update', { id: d.id, text: editText(), hold: false });
                        setEditing('');
                      }}
                    >
                      {tr('m1509f561f241')}
                    </button>
                    <IconButton
                      icon="close"
                      label={tr('m6fa271453f8a')}
                      onClick={async () => {
                        await act('queue.update', { id: d.id, hold: false });
                        setEditing('');
                      }}
                    />
                  </Show>
                </div>
              )}
            </For>
          </div>
        </Show>
        <Show when={reply()}>
          <div class="reply-banner">
            <Icon name="back" size="var(--size-13px)" />
            <span>
              {tr('m2e89f01dcbda')}
              {reply()!.role === 'user' ? 'your message' : props.agent.name}
              <small>{reply()!.text.slice(0, 90)}</small>
            </span>
            <IconButton
              icon="close"
              label={tr('m2355f7315019')}
              onClick={() => setReply(undefined)}
            />
          </div>
        </Show>
        <Show when={props.agent.status === 'error'}>
          <div class="notice error">
            <Icon name="circle" size="var(--size-14px)" />
            {tr('m57d960736983')}
          </div>
        </Show>
        <form class="composer" onSubmit={send}>
          <Show when={attachments().length}>
            <div class="attachment-chips">
              <For each={attachments()}>
                {(a, i) => (
                  <span>
                    <Icon name="file" size="var(--size-12px)" />
                    {a.name}
                    <button
                      type="button"
                      aria-label={`Remove ${a.name}`}
                      onClick={() => setAttachments((v) => v.filter((_, n) => n !== i()))}
                    >
                      <Icon name="close" size="var(--size-12px)" />
                    </button>
                  </span>
                )}
              </For>
            </div>
          </Show>
          <textarea
            ref={input}
            aria-label={`Message ${props.agent.name}`}
            placeholder={`Message ${props.agent.name}…`}
            value={draft()}
            rows={2}
            onInput={(e) => {
              setDraft(e.currentTarget.value);
              setMention(e.currentTarget.value.endsWith('@'));
            }}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                (snapshot()?.settings.sendShortcut === 'mod-enter'
                  ? e.ctrlKey || e.metaKey
                  : !e.ctrlKey && !e.metaKey)
              ) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <Show when={mention()}>
            <div class="dropdown mention-menu">
              <span class="menu-label">{tr('m031895807a17')}</span>
              <For each={snapshot()?.agents.filter((a) => a.id !== props.agent.id)}>
                {(a) => (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft((v) => v + a.name + ' ');
                      setMention(false);
                      input.focus();
                    }}
                  >
                    <Avatar hue={a.hue} shape={a.shape} size="var(--size-22px)" />
                    <strong>{a.name}</strong>
                    <span>{a.title}</span>
                    <Badge>{tr('m11b39c93777e')}</Badge>
                  </button>
                )}
              </For>
            </div>
          </Show>
          <Show when={working()}>
            <button
              type="button"
              class="subtle small"
              disabled={!draft().trim() || !!attachments().length}
              onClick={async () => {
                try {
                  await command('message.steer', {
                    agentId: props.agent.id,
                    conversationId: cid(),
                    text: draft(),
                  });
                  setDraft('');
                  notify(
                    'Steering saved for the next provider call. Queue or send a turn to apply it.',
                  );
                } catch (e: any) {
                  notify(e.message);
                }
              }}
            >
              {tr('m1dbe004fd50b')}
            </button>
          </Show>
          <div class="composer-controls">
            <div class="composer-left">
              <div class="composer-add">
                <IconButton
                  icon="plus"
                  label={tr('mfdf1ca9c96f6')}
                  onClick={() => {
                    setModelMenu(false);
                    setAddMenu(!addMenu());
                  }}
                />
                <Show when={addMenu()}>
                  <div class="dropdown">
                    <button
                      type="button"
                      onClick={() => {
                        file.click();
                        setAddMenu(false);
                      }}
                    >
                      <Icon name="file" size="var(--size-14px)" />
                      {tr('me697cc1e45af')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        props.onPanel('Skills');
                        setAddMenu(false);
                      }}
                    >
                      <Icon name="sparkles" size="var(--size-14px)" />
                      {tr('mb3f9d2207f23')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        props.onPanel('Browser');
                        setAddMenu(false);
                        notify('Use Teach a task in the browser pane to record and review steps.');
                      }}
                    >
                      <Icon name="globe" size="var(--size-14px)" />
                      {tr('m2ff0fbbee287')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDepthOpen(true);
                        setAddMenu(false);
                      }}
                    >
                      <Icon name="help" size="var(--size-14px)" />
                      {tr('ma3e6d8ef0dc8')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVoiceOpen(true);
                        setAddMenu(false);
                      }}
                    >
                      <Icon name="mic" size="var(--size-14px)" />
                      {tr('m69d796c86eee')}
                    </button>
                  </div>
                </Show>
              </div>
              <IconButton
                icon="hash"
                label={tr('m031895807a17')}
                onClick={() => {
                  setDraft((v) => v + '@');
                  setMention(true);
                }}
              />
              <span class="composer-hint">
                {working() ? 'Your next message will be queued' : 'Give an idea a little momentum'}
              </span>
            </div>
            <div class="composer-right">
              <IconButton icon="mic" label={tr('md9847d29cc12')} onClick={dictate} />
              <Show
                when={working()}
                fallback={
                  <button
                    class="send-button"
                    type="submit"
                    aria-label={draft().trim() ? 'Send message' : 'Voice conversation'}
                    onClick={(e) => {
                      if (!draft().trim()) {
                        e.preventDefault();
                        setVoiceOpen(true);
                      }
                    }}
                    disabled={sending()}
                  >
                    <Icon name={draft().trim() ? 'up' : 'voice'} size="var(--size-18px)" />
                  </button>
                }
              >
                <IconButton
                  icon="stop"
                  label={tr('ma8b750b1f323')}
                  class="stop-button"
                  onClick={() =>
                    void act('agent.interrupt', { id: props.agent.id, conversationId: cid() })
                  }
                />
                <button
                  class="send-button"
                  type="submit"
                  aria-label={tr('m891d4ef2928c')}
                  disabled={!draft().trim() || sending()}
                >
                  <Icon name="up" size="var(--size-18px)" />
                </button>
              </Show>
            </div>
          </div>
          <input
            type="file"
            ref={file}
            hidden
            multiple
            onChange={(e) => void attach(e.currentTarget.files)}
          />
        </form>
        <div class="composer-caption">
          <span>
            <Icon name="shield" size="var(--size-10px)" />
            {props.agent.provider === 'demo'
              ? 'Offline demo · Simulated replies'
              : 'Runs on this computer'}
          </span>
          <span>
            {snapshot()?.settings.sendShortcut === 'mod-enter' ? '⌘/Ctrl + Enter' : 'Enter'}
            {tr('m1044b2d7aa48')} <span class="caption-dot">·</span>
            {tr('m5e4b35c48f13')}
          </span>
        </div>
      </div>
    </div>
  );
}
function MessageText(props: { text: string }) {
  return (
    <div class="message-text">
      <For each={props.text.split(/(```[\s\S]*?```)/g)}>
        {(part) =>
          part.startsWith('```') ? (
            <pre>
              <code>{part.replace(/^```[^\n]*\n?/, '').replace(/```$/, '')}</code>
            </pre>
          ) : (
            <For each={part.split(/(\*\*[^*]+\*\*)/g)}>
              {(piece) => (piece.startsWith('**') ? <strong>{piece.slice(2, -2)}</strong> : piece)}
            </For>
          )
        }
      </For>
    </div>
  );
}
