import BackupModels from './BackupModels';
import ChatInsight from './ChatInsight';
import { BrowserThumbnail, RecordingClock } from './BrowserActivity';
import { label as displayLabel } from '../i18n';
import {
  FAILED_MESSAGES_CLEARED_EVENT,
  SESSION_GENERATION_KEY,
  currentSessionEpoch,
  loadFailedBrowserMessages,
  saveFailedBrowserMessage,
} from '../browserFailedMessages';
import {
  endSessionState,
  settleSend,
  type BrowserMessageState,
  type SendOutcome,
} from '../browserSendState';
import { t as tr, threadLabel } from '../i18n';
import { AgentDepth } from './Depth';
import { RoutineForm } from './Schedule';
import { Usage } from './Usage';
import {
  Terminal,
  Tables,
  BrowserProfiles,
  ClearHistory,
  Connections,
  FileLibrary,
} from './WebFeatures';
import { TeachControls } from './WebVoice';
import {
  createSignal,
  createMemo,
  createEffect,
  on,
  onMount,
  onCleanup,
  For,
  Show,
} from 'solid-js';
import { snapshot, act, command, notify, identity, SessionExpiredError } from '../api';
import type { Agent } from '../../shared/types';
import Avatar from './Avatar';
import Icon from './Icon';
import { IconButton, Empty, Badge, Modal, Toggle } from './UI';
import { SkillsDialog, Memories } from './Knowledge';
// The control that opened the side panel for this open session. Escape closes the panel and returns
// focus here. The app records it when the panel opens from closed and forgets it when the panel closes,
// so moves between the panel's own tabs keep the same opener.
let panelOpener: HTMLElement | null = null;
export function rememberPanelOpener() {
  panelOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
}
export function forgetPanelOpener() {
  panelOpener = null;
}
export default function SidePanel(props: {
  agent: Agent;
  conversationId?: string;
  tab: string;
  onTab: (tab: string) => void;
  onClose: () => void;
  onEdit: () => void;
  onThread: (id: string) => void;
}) {
  const [newRoutine, setNewRoutine] = createSignal(false);
  const [expanded, setExpanded] = createSignal(false);
  let root!: HTMLElement;
  onMount(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // A dialog above the panel owns Escape; typing in a field keeps its own Escape.
      if (
        [...document.querySelectorAll<HTMLElement>('.modal-overlay, [role="dialog"]')].some(
          (el) => el !== root,
        )
      )
        return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      const opener = panelOpener;
      panelOpener = null;
      props.onClose();
      queueMicrotask(() => {
        if (opener?.isConnected) opener.focus();
      });
    };
    document.addEventListener('keydown', key);
    onCleanup(() => document.removeEventListener('keydown', key));
  });
  return (
    <aside
      ref={root}
      role={expanded() ? 'dialog' : undefined}
      aria-modal={expanded() ? true : undefined}
      aria-label={expanded() ? tr('m4f2c8c4e4644') : undefined}
      class={`side-panel ${props.tab === 'Browser' ? 'browser-panel' : props.tab === 'Terminal' ? 'terminal-panel' : ''} ${expanded() && props.tab === 'Browser' ? 'browser-expanded' : ''}`}
    >
      <header>
        <div class="panel-tabs">
          <For each={['Browser', 'Files', 'Threads', 'Terminal', 'Settings']}>
            {(t) => (
              <button classList={{ active: props.tab === t }} onClick={() => props.onTab(t)}>
                {displayLabel(t)}
              </button>
            )}
          </For>
        </div>
        <Show when={props.tab !== 'Launcher'}>
          <IconButton
            icon="back"
            label={tr('r16PanelMenu')}
            onClick={() => props.onTab('Launcher')}
          />
        </Show>
        <Show when={props.tab === 'Browser'}>
          <IconButton
            icon={expanded() ? 'back' : 'maximize'}
            label={expanded() ? tr('r16CollapseBrowser') : tr('m182b7ae1f99f')}
            onClick={() => setExpanded(!expanded())}
          />
        </Show>
        <Show when={props.tab === 'Browser'}>
          <button class="browser-back-to-chat" onClick={props.onClose}>
            {tr('r16BackToChat')}
          </button>
        </Show>
        <IconButton icon="close" label={tr('m952218264350')} onClick={props.onClose} />
      </header>
      <Show when={props.tab === 'Launcher'}>
        <div class="side-panel-launcher">
          <For
            each={[
              'Browser',
              'Files',
              'Threads',
              'Terminal',
              'Agent settings',
              'Big picture',
              'Ask about this chat',
            ]}
          >
            {(name) => (
              <button
                onClick={() => (name === 'Agent settings' ? props.onEdit() : props.onTab(name))}
              >
                <Icon
                  name={
                    name === 'Browser'
                      ? 'monitor'
                      : name === 'Files'
                        ? 'folder'
                        : name === 'Threads'
                          ? 'chat'
                          : name === 'Terminal'
                            ? 'terminal'
                            : 'settings'
                  }
                  size="var(--size-15px)"
                />
                {tr('mb8039d1d54bf')}
                {name === 'Big picture'
                  ? tr('r16BigPicture')
                  : name === 'Ask about this chat'
                    ? tr('r16AskChat')
                    : displayLabel(name)}
              </button>
            )}
          </For>
          <BrowserThumbnail agentId={props.agent.id} onOpen={() => props.onTab('Browser')} />
        </div>
      </Show>
      <Show when={props.tab === 'Big picture' || props.tab === 'Ask about this chat'}>
        <div class="panel-scroll">
          <ChatInsight
            agentId={props.agent.id}
            conversationId={props.conversationId || props.agent.id}
            overview={props.tab === 'Big picture'}
          />
        </div>
      </Show>
      <Show when={props.tab === 'Terminal'}>
        <Terminal agentId={props.agent.id} />
      </Show>
      <Show when={props.tab === 'Browser'}>
        <BrowserPane agent={props.agent} conversationId={props.conversationId} />
      </Show>
      <Show when={props.tab === 'Files'}>
        <div class="panel-scroll">
          <div class="notice">{tr('m256630c11c59')}</div>
          <For
            each={snapshot()
              ?.messages.filter((m) => m.agentId === props.agent.id)
              .flatMap((m) => m.attachments || [])}
          >
            {(a) => (
              <a class="attachment" download={a.name} href={a.content}>
                <Icon name="file" size="var(--size-15px)" />
                {a.name}
              </a>
            )}
          </For>
          <Show
            when={
              !snapshot()?.messages.some(
                (m) => m.agentId === props.agent.id && m.attachments?.length,
              )
            }
          >
            <Empty icon="folder" title={tr('m49abaf804ab3')} description={tr('ma83026d5c99a')} />
          </Show>
        </div>
      </Show>
      <Show when={props.tab === 'Threads'}>
        <div class="panel-scroll">
          <button
            class="subtle full-width"
            onClick={async () => {
              const t = await act('thread.create', { agentId: props.agent.id, name: 'New thread' });
              if (t) props.onThread(t.id);
            }}
          >
            <Icon name="plus" size="var(--size-14px)" />
            {tr('m73d023a30e4e')}
          </button>
          <For each={snapshot()?.threads.filter((t) => t.agentId === props.agent.id)}>
            {(t) => (
              <div class="panel-thread">
                <button onClick={() => props.onThread(t.id)}>
                  <Icon name="branch" size="var(--size-14px)" />
                  {threadLabel(t)}
                </button>
                <Badge>{t.archived ? tr('mbdb86505f806') : tr('m92340695899b')}</Badge>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.tab === 'Skills'}>
        <SkillsDialog agentId={props.agent.id} onClose={props.onClose} />
      </Show>
      <Show when={props.tab === 'Memories'}>
        <Show when={props.agent.id} keyed>
          {(agentId) => <Memories agentId={agentId} />}
        </Show>
      </Show>
      <Show when={props.tab === 'Folders'}>
        <div class="panel-scroll">
          <FileLibrary agentId={props.agent.id} />
          <button disabled title={tr('m8239599765c9')}>
            {tr('mc066345054e0')}
          </button>
        </div>
      </Show>
      <Show when={props.tab === 'Backup models'}>
        <div class="panel-scroll">
          <BackupModels agentId={props.agent.id} />
        </div>
      </Show>
      <Show when={props.tab === 'Apps'}>
        <div class="panel-scroll">
          <Connections />
        </div>
      </Show>
      <Show when={props.tab === 'Usage'}>
        <div class="panel-scroll">
          <Usage agentId={props.agent.id} />
        </div>
      </Show>
      <Show when={props.tab === 'Permissions'}>
        <AgentDepth
          agentId={props.agent.id}
          conversationId={props.conversationId || props.agent.id}
          onClose={() => props.onTab('Launcher')}
        />
      </Show>
      <Show when={props.tab === 'Routines'}>
        <div class="panel-scroll agent-routines-preview">
          <header>
            <h2>{tr('m61b7bb44e2b4')}</h2>
            <IconButton
              icon="plus"
              label={tr('md5c418c74811')}
              onClick={() => setNewRoutine(true)}
            />
          </header>
          <Show
            when={snapshot()?.routines.some((r) => r.agentId === props.agent.id)}
            fallback={<p>{tr('mb290a8717059')}</p>}
          >
            <For each={snapshot()?.routines.filter((r) => r.agentId === props.agent.id)}>
              {(routine) => (
                <div class="preview-row">
                  <Icon name="calendar" />
                  <span>
                    <strong>{routine.name}</strong>
                    <small>
                      {routine.time} · {routine.timezone}
                    </small>
                  </span>
                  <Badge>{routine.enabled ? tr('m92c1cdfdf4cb') : tr('m75081b593d15')}</Badge>
                </div>
              )}
            </For>
          </Show>
          <Show when={newRoutine()}>
            <RoutineForm agentId={props.agent.id} onClose={() => setNewRoutine(false)} />
          </Show>
          <small>{tr('m3b20232f9599')}</small>
        </div>
      </Show>
      <Show when={props.tab === 'Advanced'}>
        <div class="panel-scroll agent-advanced-preview">
          <h2>{tr('m9f088dbebd6c')}</h2>
          <div class="preview-group">
            <div class="preview-row">
              <span>
                <strong>{tr('m8b9a63c79852')}</strong>
                <small>{tr('me0896683508e')}</small>
              </span>
              <button class="subtle small" onClick={props.onClose}>
                {tr('m0114a7f6adff')}
              </button>
            </div>
            <div class="preview-row">
              <span>
                <strong>{tr('mfb8d08a269c2')}</strong>
                <small>{tr('m4f246ff0c4e7')}</small>
              </span>
              <Badge>{tr('m1d183f3f10e9')}</Badge>
            </div>
            <div class="preview-row">
              <span>
                <strong>{tr('m865e85c6fbf9')}</strong>
                <small>{tr('m47d000537fca')}</small>
              </span>
            </div>
          </div>
          <div class="preview-group">
            <div class="preview-row">
              <span>
                <strong>{tr('mdb18382a249e')}</strong>
                <small>{tr('mbcd1a904e290')}</small>
              </span>
              <button
                class="subtle"
                onClick={async () => {
                  const thread = await act('thread.create', {
                    agentId: props.agent.id,
                    name: 'New thread',
                  });
                  if (thread) props.onThread(thread.id);
                }}
              >
                {tr('me4bb9f1ece9a')}
              </button>
            </div>
          </div>
          <div class="preview-group">
            <div class="preview-row">
              <span>
                <strong>{tr('m576ab1b2e621')}</strong>
                <small>{tr('m595f7c2c5c88')}</small>
              </span>
              <ClearHistory agentId={props.agent.id} />
            </div>
          </div>
          <div class="preview-group">
            <div class="preview-row">
              <span>
                <strong>{tr('mbb1521eb8ab8')}</strong>
                <small>{tr('r9RotateHint')}</small>
              </span>
              <Toggle
                label={tr('mbb1521eb8ab8')}
                value={!!props.agent.autoRotateContext}
                onChange={(value) =>
                  void act('agent.update', { id: props.agent.id, autoRotateContext: value })
                }
              />
            </div>
          </div>
          <div class="preview-group">
            <div class="preview-row">
              <span>
                <strong>{tr('m6db3fa0d5d78')}</strong>
                <small>{tr('r9PreviewHint')}</small>
              </span>
              <Toggle
                label={tr('m6db3fa0d5d78')}
                value={!!props.agent.previewTasks}
                onChange={(value) =>
                  void act('agent.update', { id: props.agent.id, previewTasks: value })
                }
              />
            </div>
          </div>
          <button onClick={() => props.onTab('Memories')}>{tr('m016b71096fb6')}</button>
          <BrowserProfiles agentId={props.agent.id} />
        </div>
      </Show>
      <Show when={props.tab === 'Tables'}>
        <div class="panel-scroll">
          <Tables agentId={props.agent.id} />
        </div>
      </Show>
      <Show when={props.tab === 'Instructions'}>
        <div class="panel-scroll">
          <h2>{tr('m934652dce41d')}</h2>
          <header class="instructions-file-header">
            <Icon name="file" />
            <span>
              <strong>{tr('ma54ff182c7e8')}</strong>
              <small>{tr('m8cc050956da7')}</small>
            </span>
            <Badge>{tr('m14934434d409')}</Badge>
          </header>
          <p>{tr('mb28b5884b992')}</p>
          <textarea
            aria-label={tr('mdc390e1824d4')}
            rows={14}
            value={props.agent.instructions}
            onChange={(e) =>
              void act('agent.update', { id: props.agent.id, instructions: e.currentTarget.value })
            }
          />
        </div>
      </Show>
      <Show
        when={
          ![
            'Browser',
            'Files',
            'Threads',
            'Settings',
            'Skills',
            'Memories',
            'Instructions',
            'Folders',
            'Tables',
            'Routines',
            'Advanced',
            'Launcher',
            'Terminal',
            'Apps',
            'Permissions',
            'Usage',
            'Backup models',
            'Big picture',
            'Ask about this chat',
          ].includes(props.tab)
        }
      >
        <Empty icon="folder" title={displayLabel(props.tab)} description={tr('mdca07dc0d432')} />
      </Show>
      <Show when={['Settings'].includes(props.tab)}>
        <div class="panel-scroll agent-details">
          <Avatar
            finish={props.agent.avatarStyle}
            eyes={props.agent.avatarEyes}
            id={props.agent.id}
            hue={props.agent.hue}
            shape={props.agent.shape}
            size="var(--size-88px)"
          />
          <h2>{props.agent.name}</h2>
          <p>{props.agent.title}</p>
          <button class="subtle full-width" onClick={props.onEdit}>
            {tr('m6ff5e7a9477a')}
            <Icon name="edit" size="var(--size-13px)" />
          </button>
          <div class="detail-row">
            <span>{tr('m472590ae974d')}</span>
            <Badge>{props.agent.provider}</Badge>
          </div>
          <div class="detail-row">
            <span>{tr('m5e2c614c23f0')}</span>
            <span>{props.agent.model}</span>
          </div>
          <div class="section-heading space">
            <h2>{tr('m934652dce41d')}</h2>
          </div>
          <p class="instruction-preview">{props.agent.instructions || tr('me59fd0ecde82')}</p>
          <div class="section-heading space">
            <h2>{tr('m66d0f523a379')}</h2>
          </div>
          <For each={snapshot()?.skills.filter((s) => s.agentIds.includes(props.agent.id))}>
            {(s) => (
              <div class="detail-row">
                <span>{s.name}</span>
                <Badge>{s.enabled ? tr('m92c1cdfdf4cb') : tr('me159b06187d3')}</Badge>
              </div>
            )}
          </For>
        </div>
      </Show>
    </aside>
  );
}
// Shared by every mounted pane in this renderer, scoped to actor and conversation.
const [browserMessages, setBrowserMessages] = createSignal<Record<string, BrowserMessageState>>(
  Object.fromEntries(
    Object.entries(loadFailedBrowserMessages()).map(([key, failed]) => [key, { failed }]),
  ),
);
// Storage is written per record, and only when that record's unresolved send changes.
// A refused write is shown: a refused save means reload recovery is unavailable; a refused clear
// means an accepted send's stored copy is still present and is retried, never sent again.
function updateBrowserMessage(
  key: string,
  update: (current: BrowserMessageState) => BrowserMessageState,
) {
  setBrowserMessages((all) => {
    const before = all[key]?.failed;
    let next = update(all[key] || {});
    if (next.failed !== before) {
      const saved = saveFailedBrowserMessage(key, next.failed);
      next = saved
        ? { ...next, storageNotice: undefined, clearPending: false, clearGeneration: undefined }
        : {
            ...next,
            storageNotice: next.failed ? 'save' : 'clear',
            clearPending: !next.failed,
            // The cleanup belongs to the session that is current now; only its end cancels it.
            clearGeneration: next.failed ? undefined : currentSessionEpoch(),
          };
    }
    return { ...all, [key]: next };
  });
}
// One retry loop per record. The loop writes the current state, so it never removes a newer send.
const clearRetries = new Set<string>();
function retryFailedClear(key: string) {
  if (clearRetries.has(key)) return;
  clearRetries.add(key);
  const attempt = () =>
    setTimeout(() => {
      if (!browserMessages()[key]?.clearPending) {
        clearRetries.delete(key);
        return;
      }
      const saved = saveFailedBrowserMessage(key, browserMessages()[key]?.failed);
      if (saved) {
        clearRetries.delete(key);
        setBrowserMessages((all) => ({
          ...all,
          [key]: {
            ...all[key],
            storageNotice: undefined,
            clearPending: false,
            clearGeneration: undefined,
          },
        }));
      } else attempt();
    }, 1000);
  attempt();
}
// Another tab ended the session: drop this tab's memory of it too.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (event) => {
    if (event.key === SESSION_GENERATION_KEY)
      window.dispatchEvent(
        new CustomEvent(FAILED_MESSAGES_CLEARED_EVENT, {
          detail: { generation: Number(event.newValue) - 1 },
        }),
      );
  });
// Sign-out and expired sessions clear stored sends; open panes drop theirs too.
if (typeof window !== 'undefined')
  window.addEventListener(FAILED_MESSAGES_CLEARED_EVENT, (event) => {
    // Only the ended session's records and pending cleanup are cancelled; a newer session's stay.
    const scope = (event as CustomEvent<{ generation?: number }>).detail?.generation;
    setBrowserMessages((all) => endSessionState(all, scope));
  });
function BrowserPane(props: { agent: Agent; conversationId?: string }) {
  const [loginRequests, setLoginRequests] = createSignal<any[]>([]);
  const [privateInput, setPrivateInput] = createSignal('');
  onMount(() => {
    if (identity()?.role !== 'owner') return;
    const poll = async () => {
      try {
        setLoginRequests(await command('browser.loginRequests'));
      } catch {}
    };
    void poll();
    const timer = setInterval(() => void poll(), 2000);
    onCleanup(() => clearInterval(timer));
  });
  const [active, setActive] = createSignal('');
  const [address, setAddress] = createSignal('');
  const [image, setImage] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');
  const [text, setText] = createSignal('');
  const messageIdentity = createMemo(
    () =>
      (identity()?.id || '') +
      ':' +
      props.agent.id +
      ':' +
      (props.conversationId || props.agent.id),
  );
  const message = () => browserMessages()[messageIdentity()] || {};
  const sendBrowserDraft = async (key: string, draft: { text: string; id: string }) => {
    if (browserMessages()[key]?.pendingId || !draft.text.trim()) return;
    const epoch = currentSessionEpoch();
    updateBrowserMessage(key, (state) => ({
      ...state,
      pendingId: draft.id,
      error: '',
      sent: false,
      sessionEnded: false,
    }));
    let outcome: SendOutcome = 'accepted';
    let error = '';
    try {
      await command('message.send', {
        agentId: props.agent.id,
        recipientId: props.agent.id,
        conversationId: props.conversationId || props.agent.id,
        clientMessageId: draft.id,
        text: draft.text.trim(),
      });
    } catch (cause) {
      outcome = cause instanceof SessionExpiredError ? 'expired' : 'unacknowledged';
      error = cause instanceof Error ? cause.message : String(cause);
    }
    const ended = currentSessionEpoch() !== epoch;
    updateBrowserMessage(key, (state) =>
      settleSend(state, draft, outcome, error, Date.now(), ended, epoch),
    );
    if (browserMessages()[key]?.clearPending) retryFailedClear(key);
  };
  let currentGeneration = 0;
  const tabs = () => snapshot()?.browserTabs.filter((t) => t.agentId === props.agent.id) || [];
  const tab = () =>
    tabs().find((t) => t.id === active()) || tabs().find((t) => t.focused) || tabs()[0];
  const focusedTabId = createMemo(() => tab()?.id);
  createEffect(
    on(focusedTabId, (id) => {
      const generation = ++currentGeneration;
      setImage('');
      setError('');
      setBusy(!!id);
      if (id)
        void command('browser.focus', { id })
          .then(() => {
            if (generation === currentGeneration) return view(id);
          })
          .catch((e) => {
            if (generation === currentGeneration) {
              setError(e.message);
              setBusy(false);
            }
          });
    }),
  );
  createEffect(() => setAddress(tab()?.url || ''));
  async function view(id = tab()?.id) {
    if (!id) return;
    const gen = ++currentGeneration;
    setBusy(true);
    setError('');
    try {
      const result = await command('browser.view', { id });
      if (gen === currentGeneration) setImage('data:image/jpeg;base64,' + result.image);
    } catch (e: any) {
      if (gen === currentGeneration) setError(e.message);
    } finally {
      if (gen === currentGeneration) setBusy(false);
    }
  }
  async function run(kind: string, extra: Record<string, unknown> = {}) {
    if (!tab()) return;
    setBusy(true);
    try {
      await command('browser.action', { id: tab()!.id, kind, ...extra });
      await view();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }
  onCleanup(() => {
    currentGeneration++;
  });
  return (
    <div class="browser-pane">
      <div class="browser-tab-strip">
        <For each={tabs()}>
          {(t) => (
            <div classList={{ active: tab()?.id === t.id }}>
              <button
                aria-current={tab()?.id === t.id ? 'page' : undefined}
                onClick={() => setActive(t.id)}
              >
                <Icon name="globe" size="var(--size-10px)" />
                {t.title || tr('m40126b0e9d2e')}
              </button>
              <button
                aria-label={tr('m85b9af5d0ea9', { v0: t.title })}
                disabled={busy()}
                onClick={async () => {
                  if (busy()) return;
                  const generation = ++currentGeneration;
                  setBusy(true);
                  try {
                    await act('browser.close', { id: t.id });
                    if (active() === t.id) setActive('');
                  } finally {
                    if (generation === currentGeneration) setBusy(false);
                  }
                }}
              >
                <Icon name="close" size="var(--size-10px)" />
              </button>
            </div>
          )}
        </For>
        <IconButton
          icon="plus"
          label={tr('mf34bc7d8808d')}
          onClick={async () => {
            setBusy(true);
            const t = await act('browser.open', { agentId: props.agent.id });
            setBusy(false);
            if (t) setActive(t.id);
          }}
        />
      </div>
      <form
        class="browser-address"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const t = tab()
            ? await act('browser.navigate', { id: tab()!.id, url: address() })
            : await act('browser.open', { agentId: props.agent.id, url: address() });
          setBusy(false);
          if (t) {
            setActive(t.id);
            await view(t.id);
          }
        }}
      >
        <IconButton
          icon="back"
          label={tr('m6aadac2f2b7a')}
          disabled={!tab() || busy()}
          onClick={() => void run('back')}
        />
        <IconButton
          icon="refresh"
          label={tr('m437d0d63bfbd')}
          disabled={!tab() || busy()}
          onClick={() => void run('reload')}
        />
        <label>
          <Icon name="lock" size="var(--size-10px)" />
          <input
            aria-label={tr('md2a2b07c40e3')}
            required
            placeholder={tr('m1ac146856310')}
            value={address()}
            onInput={(e) => setAddress(e.currentTarget.value)}
          />
        </label>
        <button type="submit" aria-label={tr('m340c83f50f78')}>
          <Icon name="arrow" size="var(--size-13px)" />
        </button>
      </form>
      <Show when={tab()}>
        <div class="browser-status">
          <Show when={tab()!.recording}>
            <RecordingClock startedAt={tab()!.recordingStartedAt} />
          </Show>
          <span class="status-dot" />
          <span>
            {tab()!.recording
              ? tr('r16RecordsSteps', { name: props.agent.name })
              : tab()!.takeover
                ? tr('m4e25a5481aaf')
                : tr('m8d71a9fc340d', { v0: props.agent.name })}
          </span>
          <button
            onClick={() =>
              void act('browser.takeover', { id: tab()!.id, takeover: !tab()!.takeover })
            }
          >
            {tab()!.takeover ? tr('mccf0cdcce653') : tr('m66abfef02cd8')}
          </button>
        </div>
      </Show>
      <form
        class="browser-agent-message"
        onSubmit={async (event) => {
          event.preventDefault();
          const key = messageIdentity();
          const current = browserMessages()[key];
          if (current?.failed || !current?.draft) return;
          await sendBrowserDraft(key, current.draft);
        }}
      >
        <label>
          {tr('r16BrowserMessageAgent')}
          <input
            value={message().draft?.text || ''}
            required
            maxlength={100000}
            onInput={(event) => {
              const text = event.currentTarget.value;
              updateBrowserMessage(messageIdentity(), (state) => ({
                ...state,
                draft: text ? { text, id: crypto.randomUUID() } : undefined,
                sent: false,
                error: state.failed ? state.error : '',
              }));
            }}
          />
        </label>
        <button
          disabled={!!message().pendingId || !!message().failed || !message().draft?.text.trim()}
        >
          {tr('r16BrowserMessageSend')}
        </button>
        <Show when={message().error}>
          <p role="alert">{message().error}</p>
        </Show>
        <Show when={message().failed}>
          {(failed) => (
            <div class="browser-failed-message">
              <p>{failed().text}</p>
              <p>{tr('r17FailedRetryKeepsId')}</p>
              <Show when={message().storageNotice === 'save'}>
                <p role="alert">{tr('r17FailedSaveUnavailable')}</p>
              </Show>
              <p>{tr('r17FailedStorageLimitation')}</p>
              <button
                type="button"
                disabled={!!message().pendingId}
                onClick={() => void sendBrowserDraft(messageIdentity(), failed())}
              >
                {tr('r16RetryPreviousMessage')}
              </button>
              <button
                type="button"
                disabled={!!message().pendingId}
                onClick={() =>
                  updateBrowserMessage(messageIdentity(), (state) => ({
                    ...state,
                    failed: undefined,
                    error: '',
                  }))
                }
              >
                {tr('r16DiscardPreviousMessage')}
              </button>
            </div>
          )}
        </Show>
        <Show when={message().storageNotice === 'clear'}>
          <p role="alert">{tr('r17FailedClearRetrying')}</p>
        </Show>
        <Show when={message().sent}>
          <p role="status">{tr('r16BrowserMessageSent')}</p>
        </Show>
        <Show when={message().sessionEnded}>
          <p role="alert">{tr('r17SendSessionEnded')}</p>
        </Show>
      </form>
      <Show when={error()}>
        <div class="notice error">
          {error()}
          <button onClick={() => void view()}>{tr('m942087cc2d41')}</button>
        </div>
      </Show>
      <For each={loginRequests().filter((r) => r.tabId === tab()?.id)}>
        {(request) => (
          <form
            class="form-stack"
            onSubmit={async (event) => {
              event.preventDefault();
              const secret = privateInput();
              setPrivateInput('');
              try {
                await command('browser.secureInput', { id: request.id, secret });
                setLoginRequests((rows) => rows.filter((r) => r.id !== request.id));
                await view();
              } catch (e: any) {
                notify(e.message);
              }
            }}
          >
            <p>{tr('m71b79eadd7bb') + request.origin + tr('m07b86c5cc195')}</p>
            <input
              type="password"
              required
              autocomplete="off"
              aria-label={tr('m8cb0c1cc70fe')}
              value={privateInput()}
              onInput={(e) => setPrivateInput(e.currentTarget.value)}
            />
            <button type="submit">{tr('mc7a8dc2e0389')}</button>
            <For
              each={snapshot()?.vault.filter((item) => {
                try {
                  return item.kind === 'login' && new URL(item.website).origin === request.origin;
                } catch {
                  return false;
                }
              })}
            >
              {(item) => (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await command('browser.secureInput', { id: request.id, vaultId: item.id });
                      setLoginRequests((rows) => rows.filter((r) => r.id !== request.id));
                      await view();
                    } catch (e: any) {
                      notify(e.message);
                    }
                  }}
                >
                  {tr('mfc2f72e53831') + item.name}
                </button>
              )}
            </For>
          </form>
        )}
      </For>
      <div class="browser-viewport" role="region" aria-label={tr('m005774922b93')} tabIndex={0}>
        <Show
          when={image()}
          fallback={
            <Empty
              icon="globe"
              title={busy() ? tr('m43b5d7fb45d1') : tr('mc9bdb01c67ec')}
              description={tr('m7cdbf4c212e1')}
            >
              <button
                class="subtle"
                disabled={busy()}
                onClick={async () => {
                  setBusy(true);
                  const t = await act('browser.open', { agentId: props.agent.id });
                  setBusy(false);
                  if (t) setActive(t.id);
                }}
              >
                {tr('mc5f80ff7cca7')}
                <Icon name="arrow" size="var(--size-13px)" />
              </button>
            </Empty>
          }
        >
          <img
            alt={tr('m005774922b93')}
            src={image()}
            classList={{ loading: busy() }}
            onClick={(e) => {
              if (busy() || !tab()?.takeover) {
                if (!tab()?.takeover) notify(tr('ma7552dfca8f1'));
                return;
              }
              const rect = e.currentTarget.getBoundingClientRect();
              void run('click', {
                x: ((e.clientX - rect.left) / rect.width) * 1200,
                y: ((e.clientY - rect.top) / rect.height) * 800,
              });
            }}
          />
        </Show>
      </div>
      <Show when={tab()}>
        <div class="browser-owner-input">
          <input
            aria-label={tr('m6e333a71d42b')}
            placeholder={tr('m300c5be51cbf')}
            value={text()}
            disabled={!tab()?.takeover || busy()}
            onInput={(e) => setText(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && text().length) {
                void run('type', { text: text() });
                setText('');
              }
            }}
          />
          <IconButton
            icon="send"
            label={tr('m922b4f8b15a5')}
            disabled={!tab()?.takeover || busy() || !text().length}
            onClick={() => {
              void run('type', { text: text() });
              setText('');
            }}
          />
          <IconButton
            icon="arrow"
            label={tr('m046a553e480e')}
            disabled={!tab()?.takeover || busy()}
            onClick={() => void run('press', { key: 'Enter' })}
          />
        </div>
      </Show>
      <div class="browser-footer">
        <Icon name="shield" size="var(--size-11px)" />
        <span>
          {tr('m8ca3e7e3ab6c')}
          {busy() ? tr('mdfe40efe921f') : tr('ma38871e1326b')}
        </span>
        <TeachControls
          tabId={tab()?.id}
          agentId={props.agent.id}
          conversationId={props.conversationId}
          onRun={view}
        />
      </div>
    </div>
  );
}
