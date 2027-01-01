import { ATTACHMENT_FILE_MAX_BYTES } from '../../shared/contracts';
import { narrationVisible } from '../../shared/response-style';
import { latestFailure } from '../turn-notice';
import BrowserActivity from './BrowserActivity';
import Delegations from './Delegations';
import Questions, { canAnswerQuestions } from './Questions';
import { hiddenQuietMessage } from '../../shared/quiet-run';
import { label as displayLabel } from '../i18n';
import { t as tr, threadLabel } from '../i18n';
import { VoiceLoop } from './WebVoice';
import { AgentDepth, ActivityCards } from './Depth';
import { identity } from '../api';
import { thinkingOpen, setThinkingOpen } from '../thinking-state';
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
import { snapshot, act, notify, command, refresh } from '../api';
import Avatar from './Avatar';
import Icon from './Icon';
import { IconButton, Badge, Empty } from './UI';
export default function Conversation(props: {
  agent: Agent;
  conversationId?: string;
  title?: string;
  onEdit: () => void;
  settingsOpen?: boolean;
  browserOpen?: boolean;
  launcherOpen?: boolean;
  onPanel: (name: string) => void;
  onAgent: (id: string) => void;
}) {
  // Snapshot refreshes replace message objects; retain only the user's disclosure choices.
  const [expandedDetails, setExpandedDetails] = createSignal(new Set<string>());
  const rememberDetails = (key: string, element: HTMLDetailsElement) => {
    if (!element.isConnected) return;
    const open = element.open;
    setExpandedDetails((previous) => {
      if (previous.has(key) === open) return previous;
      const next = new Set(previous);
      if (open) next.add(key);
      else next.delete(key);
      return next;
    });
  };
  const [questionsOpen, setQuestionsOpen] = createSignal(false);
  const questions = () =>
    (snapshot()?.questions || []).filter(
      (question) => question.agentId === props.agent.id && question.conversationId === cid(),
    );
  const pendingQuestions = () => questions().filter((question) => question.status === 'pending');
  const questionScope = createMemo(() => props.agent.id + ':' + (props.conversationId || ''));
  createEffect(on(questionScope, () => setQuestionsOpen(false)));
  const [voiceOpen, setVoiceOpen] = createSignal(false);
  const [depthOpen, setDepthOpen] = createSignal(false);
  let stopDictation: (() => void) | undefined;
  let stopSpeech: (() => void) | undefined;
  onCleanup(() => {
    stopDictation?.();
    stopSpeech?.();
  });
  const dictate = () => {
    if (props.agent.voiceEnabled === false) return;
    stopDictation?.();
    stopDictation = startBrowserDictation(
      (text) => setDraft((d) => d + (d ? ' ' : '') + text),
      notify,
    );
  };
  let autoSpeech: (() => void) | undefined;
  let spokenScope = '';
  let spokenIds = new Set<string>();
  createEffect(() => {
    const scope = props.agent.id + ':' + (props.conversationId || props.agent.id);
    const completed = (snapshot()?.messages || []).filter(
      (message) =>
        message.conversationId === (props.conversationId || props.agent.id) &&
        message.agentId === props.agent.id &&
        message.role === 'assistant' &&
        message.status === 'complete' &&
        !message.deletedAt,
    );
    if (spokenScope !== scope) {
      stopSpeech?.();
      stopDictation?.();
      setVoiceOpen(false);
      autoSpeech?.();
      autoSpeech = undefined;
      spokenScope = scope;
      spokenIds = new Set(completed.map((message) => message.id));
      return;
    }
    const fresh = completed.filter((message) => !spokenIds.has(message.id));
    completed.forEach((message) => spokenIds.add(message.id));
    if (!props.agent.spokenReplies) {
      autoSpeech?.();
      autoSpeech = undefined;
      return;
    }
    if (voiceOpen()) return; // The active voice session owns its own playback.
    for (const message of fresh)
      autoSpeech = speakBrowserText(message.text, notify, { interrupt: false });
  });
  createEffect(() => {
    if (props.agent.voiceEnabled === false) {
      stopDictation?.();
      setVoiceOpen(false);
    }
  });
  onCleanup(() => autoSpeech?.());
  const [draft, updateDraft] = createSignal('');
  let draftRevision = 0;
  const setDraft = (next: string | ((previous: string) => string)) => {
    draftRevision++;
    return updateDraft(next);
  };
  const [query, setQuery] = createSignal('');
  const [searchResults, setSearchResults] = createSignal<Message[] | undefined>();
  const [searching, setSearching] = createSignal(false);
  const [pinned, setPinned] = createSignal(false);
  const [reply, setReply] = createSignal<Message>();
  const [attachments, setAttachments] = createSignal<
    { name: string; size: number; content: string }[]
  >([]);
  const [optimistic, setOptimistic] = createSignal<Message>();
  let retryRequest: any;
  const [sending, setSending] = createSignal(false);
  const [editing, setEditing] = createSignal('');
  const [editText, setEditText] = createSignal('');
  /** The user turn being edited in place, and its draft text. */
  const [editingTurn, setEditingTurn] = createSignal('');
  const [editTurnText, setEditTurnText] = createSignal('');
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
  createEffect(on(cid, () => setExpandedDetails(new Set<string>())));
  /** Only the newest user turn that is not already replaced can be edited. */
  const editableTurnId = createMemo(
    () =>
      (snapshot()?.messages || [])
        .filter(
          (m) => m.role === 'user' && m.conversationId === cid() && !m.replacedBy && !m.deletedAt,
        )
        .at(-1)?.id || '',
  );
  const messages = createMemo(
    () =>
      (query()
        ? searchResults() || []
        : [
            ...(snapshot()?.messages || []),
            ...(optimistic() &&
            !snapshot()?.deliveries.some((d) => d.clientMessageId === retryRequest?.clientMessageId)
              ? [optimistic()!]
              : []),
          ]
      )?.filter(
        (m) =>
          m.conversationId === cid() &&
          narrationVisible(m, snapshot()?.settings.responseStyle) &&
          (!hiddenQuietMessage(m, snapshot()?.deliveries || []) ||
            (query() &&
              !snapshot()?.deliveries.find((d) => d.id === (m.deliveryId || m.id))
                ?.quietPending)) &&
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
          if (active) notify(tr('mf3d879707bd4'));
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
    const text = draft(),
      revision = draftRevision,
      conversation = cid();
    setSending(true);
    try {
      const values = {
        agentId: props.agent.id,
        conversationId: cid(),
        text,
        replyTo: reply()?.id,
        attachments: attachments(),
      };
      if (
        !retryRequest ||
        JSON.stringify({ ...retryRequest, clientMessageId: undefined }) !== JSON.stringify(values)
      )
        retryRequest = { ...values, clientMessageId: crypto.randomUUID() };
      setOptimistic({
        id: 'optimistic-' + retryRequest.clientMessageId,
        agentId: props.agent.id,
        conversationId: cid(),
        role: 'user',
        text,
        status: 'streaming',
        createdAt: Date.now(),
        pinned: false,
        attachments: attachments(),
      });
      const submitted = retryRequest;
      await command('message.send', submitted);
      await refresh();
      if (cid() === conversation) {
        setOptimistic(undefined);
        if (retryRequest === submitted) retryRequest = undefined;
        // A response acknowledges this submission, not edits typed while it was pending.
        if (draftRevision === revision) setDraft('');
        setAttachments((current) => current.filter((item) => !values.attachments.includes(item)));
        if (reply()?.id === values.replyTo) setReply(undefined);
        nearBottom = true;
        input?.focus();
      }
    } catch (e: any) {
      if (cid() === conversation) setOptimistic((m) => (m ? { ...m, status: 'error' } : undefined));
      notify(e.message);
    } finally {
      setSending(false);
    }
  }
  async function attach(files: FileList | null) {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (f.size > ATTACHMENT_FILE_MAX_BYTES || attachments().length >= 10) {
        notify(tr('m59177b6afda1'));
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
  /** Sends the edited turn as a new turn; the old turn is marked replaced by the server. */
  async function saveTurnEdit(id: string) {
    const text = editTurnText().trim();
    if (!text) return;
    const edited = await act('message.edit', {
      id,
      text,
      clientMessageId: crypto.randomUUID(),
    });
    if (edited) {
      setEditingTurn('');
      setEditTurnText('');
    }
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
      notify(tr('md37078fe6a1f'));
    } catch {
      notify(tr('m81f31d160075'));
    }
  };
  return (
    <div class="conversation" data-chat-color={props.agent.chatColor || 'inherit'}>
      <header class="conversation-header">
        <Show when={props.agent.pendingModel}>
          <Badge>{tr('m9efdc483f995') + props.agent.pendingModel}</Badge>
        </Show>
        <button class="agent-title" aria-expanded={!!props.settingsOpen} onClick={props.onEdit}>
          <Avatar
            finish={props.agent.avatarStyle}
            eyes={props.agent.avatarEyes}
            id={props.agent.id}
            hue={props.agent.hue}
            shape={props.agent.shape}
            size="var(--size-37px)"
          />
          <span>
            <strong>
              {props.title || props.agent.name}
              <Icon name="down" size="var(--size-12px)" />
            </strong>
            <small>
              {props.title
                ? tr('m24fa64c6fa56', { v0: props.agent.name })
                : props.agent.title || tr('m4367505c5bc8')}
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
          <Badge tone={working() ? 'orange' : 'green'}>
            {working() ? tr('ma92f0449a9f7') : tr('m5fa7aac5375c')}
          </Badge>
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
            active={props.launcherOpen}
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
                  aria-label={tr('m83662830704b', { v0: p.name })}
                  aria-pressed={modelProvider() === p.id}
                  onClick={() => setModelProvider(p.id)}
                  title={p.enabled ? p.name : p.name + tr('mf0cbd792dd70')}
                >
                  <Icon name={p.kind === 'demo' ? 'sparkles' : 'globe'} size="var(--size-19px)" />
                </button>
              )}
            </For>
          </nav>
          <div class="model-menu-body">
            <strong>
              {snapshot()?.providers.find((p) => p.id === modelProvider())?.name ||
                tr('mc95521b4c93a')}
            </strong>
            <small>
              {snapshot()?.providers.find((p) => p.id === modelProvider())?.enabled
                ? tr('m9dbfd0478bd5')
                : tr('m8f353156e9d3')}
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
        <Show when={questions().length}>
          <button aria-pressed={questionsOpen()} onClick={() => setQuestionsOpen(!questionsOpen())}>
            {tr('r16Questions')} ({pendingQuestions().length})
          </button>
        </Show>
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
              {threadLabel(t)}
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
      <BrowserActivity
        open={props.browserOpen}
        agentId={props.agent.id}
        agentName={props.agent.name}
        onOpen={() => props.onPanel('Browser')}
      />
      <Delegations agentId={props.agent.id} conversationId={cid()} onAgent={props.onAgent} />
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
            {tr('m7b3b7f9afeef')}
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
          when={
            messages().length ||
            (!query() && snapshot()?.deliveries.some((d) => d.conversationId === cid() && d.quiet))
          }
          fallback={
            <Empty
              icon={pinned() ? 'pin' : 'chat'}
              title={
                pinned()
                  ? tr('mb8bcc721e4b3')
                  : query()
                    ? tr('m4680724a8a78')
                    : tr('m61f2e114b596', { v0: props.agent.name })
              }
              description={
                pinned() ? tr('m5101bf0e439d') : query() ? tr('m06cf1d8d7c75') : tr('m40352e426373')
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
                        {displayLabel(t)}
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
          <For
            each={
              !query()
                ? snapshot()?.deliveries.filter((d) => d.conversationId === cid() && d.quiet)
                : []
            }
          >
            {(run) => (
              <details
                class="quiet-run"
                open={expandedDetails().has('quiet:' + run.id)}
                onToggle={(e) => rememberDetails('quiet:' + run.id, e.currentTarget)}
              >
                <summary>{tr('r14QuietRun')}</summary>
                <For
                  each={snapshot()?.messages.filter(
                    (m) => m.deliveryId === run.id || m.id === run.id,
                  )}
                >
                  {(m) => <p>{m.text}</p>}
                </For>
              </details>
            )}
          </For>
          <For each={messages()}>
            {(m) => (
              <article id={`message-${m.id}`} class={`message ${m.role} ${m.status}`}>
                <Show when={m.role !== 'user'}>
                  <Avatar
                    id={m.fromAgentId || m.agentId || props.agent.id}
                    eyes={
                      snapshot()?.agents.find((a) => a.id === (m.fromAgentId || m.agentId))
                        ?.avatarEyes ?? props.agent.avatarEyes
                    }
                    finish={
                      snapshot()?.agents.find((a) => a.id === (m.fromAgentId || m.agentId))
                        ?.avatarStyle ?? props.agent.avatarStyle
                    }
                    hue={
                      snapshot()?.agents.find((a) => a.id === (m.fromAgentId || m.agentId))?.hue ??
                      props.agent.hue
                    }
                    shape={
                      snapshot()?.agents.find((a) => a.id === (m.fromAgentId || m.agentId))
                        ?.shape ?? props.agent.shape
                    }
                    size="var(--size-29px)"
                  />
                </Show>
                <div class="message-content">
                  <div class="message-meta">
                    <strong>
                      {m.role === 'user'
                        ? snapshot()?.settings.profileName || tr('m08b041935798')
                        : m.role === 'system'
                          ? tr('m5b6a58f5aedb')
                          : snapshot()?.agents.find((a) => a.id === m.agentId)?.name ||
                            tr('m992f2e7e43a1')}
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
                        ?.text.slice(0, 100) || tr('m4f2d5db61198')}
                    </div>
                  </Show>
                  <div
                    class="message-bubble"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setMessageMenu(m.id);
                    }}
                  >
                    <Show when={m.role === 'assistant' && m.reasoning}>
                      <ThinkingSection id={m.id} text={m.reasoning || ''} />
                    </Show>
                    <Show when={editingTurn() === m.id} fallback={<MessageText text={m.text} />}>
                      <form
                        class="turn-edit"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void saveTurnEdit(m.id);
                        }}
                      >
                        <textarea
                          aria-label={tr('m464c4ffd019e')}
                          value={editTurnText()}
                          rows={3}
                          onInput={(e) => setEditTurnText(e.currentTarget.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setEditingTurn('');
                              setEditTurnText('');
                            }
                          }}
                        />
                        <div class="turn-edit-actions">
                          <button
                            class="subtle small"
                            type="button"
                            onClick={() => setEditingTurn('')}
                          >
                            {tr('m19766ed6ccb2')}
                          </button>
                          <button class="small" type="submit" disabled={!editTurnText().trim()}>
                            {tr('mfc33054ab79c')}
                          </button>
                        </div>
                      </form>
                    </Show>
                    <Show when={m.replacedBy}>
                      <small class="stopped-label">{tr('mbf7d0f28429a')}</small>
                    </Show>
                    <Show when={m.status === 'streaming'}>
                      <span class="stream-cursor" />
                    </Show>
                    <Show when={m.status === 'stopped'}>
                      <small class="stopped-label">
                        {m.interrupted ? tr('m8d94a07ad797') : tr('m349182551dbb')}
                      </small>
                    </Show>
                    <Show
                      when={
                        m.status === 'stopped' &&
                        snapshot()?.deliveries.find((d) => d.id === m.deliveryId)?.resumable
                      }
                    >
                      <button
                        class="subtle small"
                        onClick={() =>
                          void act('delivery.resume', {
                            id: m.deliveryId,
                            clientMessageId: crypto.randomUUID(),
                          })
                        }
                      >
                        {tr(m.interrupted ? 'm31fbef162594' : 'm2a5c33b0d3c2')}
                      </button>
                    </Show>
                    <Show when={m.status === 'error'}>
                      <small class="stopped-label">
                        {m.errorReason === 'rate_limited'
                          ? limitLine(m, 'bubble')
                          : tr('maeeb3d7e9216')}
                      </small>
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
                            {tr('m550fde8751ff')}
                          </small>
                        </a>
                      )}
                    </For>
                  </div>
                  <Show when={m.deliveryId}>
                    <details
                      class="delivery-trace"
                      open={expandedDetails().has('trace:' + m.id)}
                      onToggle={(e) => rememberDetails('trace:' + m.id, e.currentTarget)}
                    >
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
                                {tr('m5fb4fc8a090e')}
                                {time(d.createdAt)}
                              </span>
                              <span>
                                <Icon name="sparkles" size="var(--size-12px)" />
                                {d.provider || m.provider || tr('m27fd4293c9b1')} ·{' '}
                                {d.model || m.model || tr('ma826bfcce620')}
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
                                {d.contextState === 'compacting'
                                  ? tr('m67afcd229f27')
                                  : displayLabel(d.status)}
                              </span>
                              <ol class="work-steps" aria-label={tr('r14WorkSteps')}>
                                <For each={d.workSteps || []}>
                                  {(step) => (
                                    <li>
                                      <strong>
                                        {step.sequence}. {step.tool}
                                      </strong>
                                      <span>
                                        {displayLabel(step.outcome)} ·{' '}
                                        {tr('r14DurationMs', { count: step.durationMs })}
                                      </span>
                                      <code>{JSON.stringify(step.inputShape)}</code>
                                    </li>
                                  )}
                                </For>
                              </ol>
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
                      {tr('mda697197bd11')}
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
                            notify(tr('ma73044eb9d7f'));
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
                              {m.reaction === reaction ? tr('m5948954e3b49') : ''}
                              {displayLabel(label)}
                              {tr('me52cc9022f36')}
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
                          {m.pinned ? tr('mee3c71613054') : tr('mff1cee744146')}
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
                    <Show
                      when={
                        m.role === 'user' &&
                        m.id === editableTurnId() &&
                        !['running', 'queued', 'held'].includes(
                          snapshot()?.deliveries.find((d) => d.id === m.id)?.status || '',
                        )
                      }
                    >
                      <IconButton
                        icon="edit"
                        label={tr('m464c4ffd019e')}
                        onClick={() => {
                          setEditTurnText(m.text);
                          setEditingTurn(m.id);
                        }}
                      />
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
                      label={m.pinned ? tr('mbe8d20ff25bd') : tr('mb936d7787033')}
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
        <Show
          when={snapshot()?.deliveries.some(
            (d) =>
              d.conversationId === cid() &&
              d.status === 'running' &&
              d.contextState === 'compacting',
          )}
        >
          <p role="status">{tr('m67afcd229f27')}</p>
        </Show>
        <Show when={working() && !messages().some((m) => m.status === 'streaming')}>
          <div class="thinking-line">
            <span />
            <span />
            <span />
            {props.agent.name}
            {tr('m81f8846b98e3')}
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
      {/* Batch 24g: the waiting question sits in the flow directly above the composer, below the transcript. */}
      <Show when={questionsOpen() || pendingQuestions().length}>
        <Questions
          agentName={props.agent.name}
          questions={questionsOpen() ? questions() : pendingQuestions()}
        />
      </Show>
      <div class="composer-area">
        <ActivityCards agentId={props.agent.id} conversationId={cid()} />
        <small class="context-estimate-row">
          {tr('m4e153bd3614a')}{' '}
          {Math.ceil(
            (snapshot()
              ?.messages.filter((m) => m.conversationId === cid() && !m.deletedAt)
              .reduce((n, m) => n + m.text.length, 0) || 0) / 4,
          )}{' '}
          / {props.agent.contextWindow || 16000}
          {tr('r17SavedContextHint')}
        </small>
        <Show when={exchanges().length}>
          <section class="agent-exchanges">
            <button onClick={() => setExchangeOpen(!exchangeOpen())}>
              <Icon name="chat" size="var(--size-15px)" />
              {exchanges().length}{' '}
              {exchanges().length === 1 ? tr('mab530a13e459') : tr('mf5cccfb73751')}
              {tr('mf8bed9a5bddb')}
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
                      <Avatar
                        finish={other()?.avatarStyle}
                        eyes={other()?.avatarEyes}
                        id={other()?.id}
                        hue={other()?.hue}
                        shape={other()?.shape}
                        size="var(--size-18px)"
                      />
                      <strong>{other()?.name || tr('m11b39c93777e')}</strong>
                      <span>{m.text.slice(0, 80)}</span>
                      <small>{displayLabel(m.status)}</small>
                    </button>
                  );
                }}
              </For>
            </Show>
          </section>
        </Show>
        <Show when={queue().some((d) => d.preview?.status === 'pending')}>
          <div class="task-previews">
            <For each={queue().filter((d) => d.preview?.status === 'pending')}>
              {(d) => (
                <section class="task-preview" aria-label={tr('r9PreviewTitle')}>
                  <h3>{tr('r9PreviewTitle')}</h3>
                  <p>{tr('r9PreviewDisclosure')}</p>
                  <blockquote>{d.preview!.task}</blockquote>
                  <ul>
                    <li>{tr('r9PreviewContext')}</li>
                    <li>{tr('r9PreviewGrants')}</li>
                    <li>{tr('r9PreviewReview')}</li>
                  </ul>
                  <button
                    onClick={() =>
                      void act('queue.update', { id: d.id, approvePreview: d.preview!.revision })
                    }
                  >
                    {tr('r9PreviewApprove')}
                  </button>
                  <button onClick={() => void act('queue.delete', { id: d.id })}>
                    {tr('r9PreviewCancel')}
                  </button>
                </section>
              )}
            </For>
          </div>
        </Show>
        <Show when={queue().length}>
          <div class="queue-list">
            <div class="queue-title">
              <Icon name="clock" size="var(--size-12px)" />
              {queue().length}
              {tr('m7f7d741131ce')}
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
              {tr('m3d393bf19a86')}
              {reply()!.role === 'user' ? tr('m21e45fd1c90d') : props.agent.name}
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
            {(() => {
              // The notice describes the latest failed turn; an older rate limit does not decide it (Batch 25 D2).
              const failed = latestFailure(messages());
              return failed?.errorReason === 'rate_limited'
                ? limitLine(failed, 'notice')
                : tr('m57d960736983');
            })()}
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
                      aria-label={tr('m9fc9271b9acf', { v0: a.name })}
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
            aria-label={tr('mfce59a5f1fa1', { v0: props.agent.name })}
            placeholder={tr('mbc7ccac9545a', { v0: props.agent.name })}
            value={draft()}
            rows={2}
            onInput={(e) => {
              setDraft(e.currentTarget.value);
              setMention(e.currentTarget.value.endsWith('@'));
            }}
            onKeyDown={(e) => {
              const first = pendingQuestions()[0];
              if (
                e.key === 'ArrowUp' &&
                !e.isComposing &&
                !e.shiftKey &&
                !e.ctrlKey &&
                !e.metaKey &&
                !e.altKey &&
                !draft() &&
                first &&
                canAnswerQuestions(props.agent.id)
              ) {
                const card = document.querySelector(`[data-question-id="${first.id}"]`);
                const options = [
                  ...(card?.querySelectorAll<HTMLInputElement>(
                    'input[type="radio"]:not(:disabled)',
                  ) || []),
                ];
                if (options.length) {
                  e.preventDefault();
                  const index = options.findIndex((option) => option.checked);
                  options[(index + 1) % options.length].click();
                  e.currentTarget.focus();
                }
                return;
              }
              if (
                !e.isComposing &&
                !e.ctrlKey &&
                !e.metaKey &&
                !e.altKey &&
                !draft() &&
                first &&
                /^[1-4]$/.test(e.key) &&
                Number(e.key) <= first.options.length &&
                canAnswerQuestions(props.agent.id)
              ) {
                e.preventDefault();
                queueMicrotask(() => {
                  const radio = document.querySelector<HTMLInputElement>(
                    `[data-question-id="${first.id}"] input[type="radio"][value="${Number(e.key) - 1}"]`,
                  );
                  radio?.click();
                  radio?.focus();
                });
                return;
              }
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
                    <Avatar
                      id={a.id}
                      eyes={a.avatarEyes}
                      finish={a.avatarStyle}
                      hue={a.hue}
                      shape={a.shape}
                      size="var(--size-22px)"
                    />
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
                  notify(tr('mebced294a871'));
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
                        notify(tr('m695920c55172'));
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
                      disabled={props.agent.voiceEnabled === false}
                      onClick={() => {
                        if (props.agent.voiceEnabled !== false) setVoiceOpen(true);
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
                {working() ? tr('m45b0f761db35') : tr('m66398184eb78')}
              </span>
            </div>
            <div class="composer-right">
              <IconButton
                icon="mic"
                label={tr('md9847d29cc12')}
                disabled={props.agent.voiceEnabled === false}
                onClick={dictate}
              />
              <Show
                when={working()}
                fallback={
                  <button
                    class="send-button"
                    type="submit"
                    aria-label={draft().trim() ? tr('m93a26b1eaff9') : tr('m399d0f64b210')}
                    onClick={(e) => {
                      if (!draft().trim()) {
                        e.preventDefault();
                        if (props.agent.voiceEnabled !== false) setVoiceOpen(true);
                      }
                    }}
                    disabled={sending() || (!draft().trim() && props.agent.voiceEnabled === false)}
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
                <IconButton
                  icon="stop"
                  label={tr('m7c1e4a2b9f08')}
                  class="stop-background-button"
                  onClick={() => void act('conversation.activity.stopbackground', { conversationId: cid() })}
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
            {props.agent.provider === 'demo' ? tr('m649fa3485621') : tr('mcb935775c420')}
          </span>
          <span>
            {snapshot()?.settings.sendShortcut === 'mod-enter'
              ? tr('mb1160f188a9b')
              : tr('mdc8659db6d41')}
            {tr('ma8cc52c9b83a')} <span class="caption-dot">·</span>
            {tr('m1d78e6d21a81')}
          </span>
        </div>
      </div>
    </div>
  );
}
/** Reasoning text, collapsed by default and kept open or shut per turn. The answer is outside it. */
function ThinkingSection(props: { id: string; text: string }) {
  const [open, setOpen] = createSignal(thinkingOpen(props.id));
  return (
    <details
      class="thinking-section"
      open={open()}
      onToggle={(e) => {
        const next = e.currentTarget.open;
        setOpen(next);
        setThinkingOpen(props.id, next);
      }}
    >
      <summary>{tr('thinkingSection')}</summary>
      <div class="thinking-text">{props.text}</div>
    </details>
  );
}
/** The plain limit sentence with the provider's name; older messages without a name keep the generic line. */
function limitLine(m: Message, part: 'bubble' | 'notice') {
  if (!m.errorProvider) return tr(part === 'bubble' ? 'rateLimitBubble' : 'rateLimitNotice');
  const values = { provider: m.errorProvider };
  if (m.errorLimit === 'usage')
    return tr(part === 'bubble' ? 'limitUsageBubble' : 'limitUsageNotice', values);
  return tr(part === 'bubble' ? 'limitRateBubble' : 'limitRateNotice', values);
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
