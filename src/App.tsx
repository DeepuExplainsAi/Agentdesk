import { readSurface } from '../shared/surfaces';
import { surfaceEvents, tickSurfaces } from './surface-feed';
import { workingSignal } from '../shared/response-style';
import PendingQuestionTabs from './components/PendingQuestionTabs';
import { remainingShare } from '../shared/provider-limits';
import { sidebarPreview } from '../shared/quiet-run';
import { appearance } from './appearance';
import { label as displayLabel } from './i18n';
import { t as tr, label } from './i18n';
import { browserTone } from './browser-sound';
import { UserControls } from './components/WebFeatures';
import {
  defaultShortcuts,
  keyChord,
  notificationAllowed,
  deliveryNotificationAllowed,
} from '../shared/user-behavior';
import { userPreferences, setUserPreferences, identity } from './api';
import { Organization } from './components/Organization';
import Logo from './assets/Logo';
import { AuthGate } from './components/Account';
import { createSignal, createMemo, createEffect, on, For, Show, onMount, onCleanup } from 'solid-js';
import {
  snapshot,
  connect,
  act,
  notify,
  toast,
  setToast,
  connection,
  command,
  pollCommand,
} from './api';
import { pollingEnabled } from './net-log';
import type { Agent } from '../shared/types';
import Icon, { type IconName } from './components/Icon';
import Avatar from './components/Avatar';
import { IconButton, Badge, Empty, Modal } from './components/UI';
import AgentEditor from './components/AgentEditor';
import Onboarding from './components/Onboarding';
import { SkillsDialog } from './components/Knowledge';
import Conversation from './components/Conversation';
import WorkspacePages from './components/WorkspacePages';
import Settings from './components/Settings';
import Schedule from './components/Schedule';
import SidePanel, { forgetPanelOpener, rememberPanelOpener } from './components/SidePanel';
import { placedLayer, closedByMenu } from './layers';
import { Memories, Library, Vault } from './components/Knowledge';
import { ChannelEditor, Threads } from './components/Channels';
import { DiskAlertBanner } from './components/DiskAlertBanner';
export type Page =
  | 'Agents'
  | 'Schedule'
  | 'Threads'
  | 'Workflows'
  | 'Memories'
  | 'Library'
  | 'Dashboard'
  | 'Providers'
  | 'Usage'
  | 'Marketplace'
  | 'Vault'
  | 'Team'
  | 'Credits'
  | 'Email'
  | 'CRM'
  | 'Network';
export const pages: { name: Page; icon: IconName }[] = [
  { name: 'Agents', icon: 'bot' },
  { name: 'Workflows', icon: 'workflow' },
  { name: 'Threads', icon: 'branch' },
  { name: 'Usage', icon: 'usage' },
  { name: 'Schedule', icon: 'calendar' },
  { name: 'Library', icon: 'library' },
  { name: 'Providers', icon: 'market' },
];
export default function App() {
  const dock = () => readSurface(snapshot()?.settings.dockPreferences);
  const [settingsTab, setSettingsTab] = createSignal('General');
  onMount(() => {
    const timer = setInterval(tickSurfaces, 1000);
    onCleanup(() => clearInterval(timer));
  });
  const [limitNow, setLimitNow] = createSignal(Date.now());
  onMount(() => {
    const heartbeat = () => {
      setLimitNow(Date.now());
      if (
        pollingEnabled() &&
        identity() &&
        identity()?.role !== 'read-only' &&
        document.visibilityState === 'visible'
      )
        void pollCommand('team.heartbeat', {
          status: localStorage.getItem('agentdesk:presence') === 'busy' ? 'busy' : 'online',
        }).catch(() => {});
    };
    heartbeat();
    const timer = setInterval(heartbeat, 15000);
    document.addEventListener('visibilitychange', heartbeat);
    onCleanup(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', heartbeat);
    });
  });
  const [channelEditor, setChannelEditor] = createSignal(false);
  const [conversationId, setConversationId] = createSignal('');
  const [page, setPage] = createSignal<Page>('Agents');
  const [selected, setSelected] = createSignal(
    new URLSearchParams(location.search).get('agent') ||
      localStorage.getItem('agentdesk:selected') ||
      '',
  );
  const [search, setSearch] = createSignal('');
  const [helpText, setHelpText] = createSignal('');
  const [savedTabsOpen, setSavedTabsOpen] = createSignal(false);
  const [filter, setFilter] = createSignal('All chats');
  const sort = () => String(snapshot()?.settings.chatOrder || 'Manual');
  const setSort = (chatOrder: string) => void act('settings.update', { chatOrder });
  const [tab, setTab] = createSignal('All');
  const [editor, setEditor] = createSignal<Agent | null | undefined>();
  // Set by the agent editor in the panel slot: saves its text as a draft, closes, then resolves.
  let flushEditor: (() => Promise<void>) | undefined;
  const [menu, setMenu] = createSignal('');
  const [settings, setSettings] = createSignal(false);
  const [folderFilter, setFolderFilter] = createSignal('');
  const [folderPreview, setFolderPreview] = createSignal(false);
  const [compactSidebar, setCompactSidebar] = createSignal(false);
  const [sidebar, setSidebar] = createSignal(window.innerWidth > 700);
  const [panel, setPanel] = createSignal('');
  // The control that opened the side panel is the one focus returns to when the panel closes.
  createEffect(
    on(
      () => !!panel(),
      (open, wasOpen) => {
        if (open && !wasOpen) rememberPanelOpener();
        if (!open) forgetPanelOpener();
      },
      { defer: true },
    ),
  );
  const [more, setMore] = createSignal(false);
  const [settingsLocal, setSettingsLocal] = createSignal(false);
  const [serverRail, setServerRail] = createSignal(false);
  const [started, setStarted] = createSignal(localStorage.getItem('agentdesk:started') === 'yes');
  const start = () => {
    localStorage.setItem('agentdesk:started', 'yes');
    setStarted(true);
    setEditor(null);
  };
  const editAgent = (a: Agent | undefined) => {
    if (a) {
      setEditor(a);
      setPanel('Agent settings');
    }
  };
  const agent = createMemo(() => snapshot()?.agents.find((a) => a.id === selected()));
  createEffect(() => {
    const list = snapshot()?.agents;
    if (list?.length && !list.some((a) => a.id === selected()) && editor() !== null)
      setSelected(list[0].id);
  });
  const pendingQuestions = (agentId?: string) =>
    (snapshot()?.questions || []).filter(
      (question) =>
        question.status === 'pending' &&
        (agentId
          ? question.agentId === agentId
          : snapshot()?.agents.some((agent) => agent.id === question.agentId && !agent.hidden)),
    );
  const agents = createMemo(() => {
    let a = (snapshot()?.agents || []).filter(
      (a) =>
        (!folderFilter() || a.folder === folderFilter()) &&
        (filter() === 'Hidden' ? a.hidden : !a.hidden) &&
        (!search() || `${a.name} ${a.title}`.toLowerCase().includes(search().toLowerCase())) &&
        (tab() === 'Unread' || filter() === 'Unread' ? a.unread : true),
    );
    if (tab() === 'Needs you') a = a.filter((agent) => pendingQuestions(agent.id).length > 0);
    if (filter() === 'Working') a = a.filter((a) => a.status === 'working');
    if (sort() === 'Recent activity') a = [...a].sort((a, b) => b.updatedAt - a.updatedAt);
    if (sort() !== 'Recent activity')
      a = [...a].sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt));
    return a;
  });
  const channel = () => snapshot()?.channels.find((c) => c.id === conversationId());
  const openChannel = (id: string) => {
    if (window.innerWidth <= 700) setSidebar(false);
    const c = snapshot()?.channels.find((c) => c.id === id);
    if (c) {
      setSelected(c.leadId);
      setConversationId(c.id);
      setPage('Agents');
    }
  };
  const openThread = (agentId: string, threadId: string) => {
    setSelected(agentId);
    setConversationId(threadId);
    setPage('Agents');
  };
  createEffect(() => {
    localStorage.setItem('agentdesk:selected', selected());
  });
  const navigate = (p: Page) => {
    setPage(p);
    setMore(false);
  };
  // The one rule for rail and top-bar menus (src/layers.ts). A menu opened here closes what it would
  // otherwise sit behind: the side panel, only while it overlays the page, and the Settings sheet.
  // Returns a promise when the editor must save and close first; the menu opens after it resolves.
  const closeBehindMenu = (): Promise<void> | undefined => {
    const panelEl = document.querySelector<HTMLElement>('.side-panel');
    const overlays = !!panelEl && ['absolute', 'fixed'].includes(getComputedStyle(panelEl).position);
    const closes = closedByMenu(overlays);
    if (panelEl && closes.includes('page-panel')) {
      forgetPanelOpener();
      setPanel('');
    }
    if (settings() && closes.includes('sheet')) {
      setSettings(false);
      setSettingsTab('General');
    }
    // The agent editor in the panel slot is an overlay at narrow widths (.editing-agent, z 30). It
    // saves its text, closes, and only then does the menu open. At wider widths it is not an overlay.
    const editorEl = document.querySelector<HTMLElement>('.editing-agent');
    if (editorEl && ['absolute', 'fixed'].includes(getComputedStyle(editorEl).position))
      return flushEditor?.();
    return undefined;
  };
  // Closing Settings returns focus to its own opener; the menu's trigger keeps focus, as it did before.
  const keepFocus = (trigger?: EventTarget | null) =>
    queueMicrotask(() => {
      if (trigger instanceof HTMLElement) trigger.focus();
    });
  const toggleMore = (trigger?: EventTarget | null) => {
    if (more()) {
      setMore(false);
      return;
    }
    if (menu() === 'help' || menu() === 'server') setMenu('');
    const closed = closeBehindMenu();
    const open = () => {
      setMore(true);
      keepFocus(trigger);
    };
    if (closed) void closed.then(open);
    else open();
  };
  const toggleTopMenu = (name: 'help' | 'server', trigger?: EventTarget | null) => {
    if (menu() === name) {
      setMenu('');
      return;
    }
    setMore(false);
    const closed = closeBehindMenu();
    const open = () => {
      setMenu(name);
      keepFocus(trigger);
    };
    if (closed) void closed.then(open);
    else open();
  };
  const openAgent = (id: string) => {
    if (window.innerWidth <= 700) setSidebar(false);
    setConversationId('');
    if (editor() === null) setEditor(undefined);
    setSelected(id);
    setPage('Agents');
    void act('agent.update', { id, unread: false });
  };
  const openQuestion = (agentId: string, conversation: string) => {
    setSettings(false);
    setSettingsTab('General');
    setPanel('');
    setEditor(undefined);
    openAgent(agentId);
    setConversationId(conversation === agentId ? '' : conversation);
  };
  onMount(() => {
    let disconnect: (() => void) | undefined;
    void connect().then((fn) => (disconnect = fn));
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const bindings = { ...defaultShortcuts, ...userPreferences()?.shortcuts };
      const action = Object.keys(bindings).find((a) => bindings[a] === keyChord(e));
      if (action && !e.repeat) {
        e.preventDefault();
        if (action === 'settings') setSettings(true);
        else if (action === 'search')
          document.querySelector<HTMLInputElement>('[aria-label="Search chats"]')?.focus();
        else if (action === 'stop') {
          if (selected()) void act('agent.interrupt', { id: selected() });
        } else {
          const target = pages.find((p) => p.name.toLowerCase() === action);
          if (target) navigate(target.name);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault();
        setSettings(true);
      }
      if (document.querySelector('[role="dialog"]') && e.key !== 'Escape') return;
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setEditor(null);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.querySelector<HTMLInputElement>('[aria-label="Search chats"]')?.focus();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebar((v) => !v);
      }
      if (e.key === 'Escape') {
        // An open menu is the top surface: it takes this Escape, so the panel below keeps its own.
        if (menu() || more()) e.preventDefault();
        setMenu('');
        setMore(false);
      }
    };
    document.addEventListener('keydown', key);
    onCleanup(() => {
      disconnect?.();
      document.removeEventListener('keydown', key);
    });
  });
  let seenDeliveries = new Set<string>();
  const actionTone = (e: MouseEvent) => {
    if (snapshot()?.settings.actionSound && (e.target as HTMLElement).closest('button'))
      browserTone((snapshot()?.settings.actionTone || 'classic') as 'classic' | 'soft' | 'off');
  };
  document.addEventListener('click', actionTone);
  onCleanup(() => document.removeEventListener('click', actionTone));
  let initialized = false;
  createEffect(() => {
    const state = snapshot();
    if (!state) return;
    const complete = state.deliveries.filter((d) => ['complete', 'error'].includes(d.status));
    if (!initialized) {
      seenDeliveries = new Set(complete.map((d) => d.id));
      initialized = true;
      return;
    }
    for (const d of complete) {
      if (seenDeliveries.has(d.id)) continue;
      seenDeliveries.add(d.id);
      if (d.suppressNotification || d.quietPending || d.quiet) continue;
      const allowed = deliveryNotificationAllowed(
        state.agents.find((a) => a.id === d.agentId),
        state.settings.notificationLevel,
        d.status,
      );
      if (
        allowed &&
        state.settings.browserSound &&
        notificationAllowed(userPreferences()?.notifications, d)
      )
        browserTone((state.settings.taskSound || 'classic') as 'classic' | 'soft' | 'off');
      const reply = state.messages.find((m) => m.deliveryId === d.id && m.role === 'assistant');
      if (
        d.status === 'complete' &&
        reply &&
        state.settings.readAloud &&
        'speechSynthesis' in window
      ) {
        const speech = new SpeechSynthesisUtterance(reply.text.replace(/[*#`]/g, ''));
        speech.voice =
          speechSynthesis.getVoices().find((v) => v.voiceURI === state.settings.speechVoice) ||
          null;
        speech.rate = Number(state.settings.speechSpeed || 1);
        speechSynthesis.speak(speech);
      }
      if (
        notificationAllowed(userPreferences()?.notifications, d) &&
        state.settings.notifications &&
        allowed &&
        document.hidden &&
        (!!(window as any).agentdeskDesktop ||
          ('Notification' in window && Notification.permission === 'granted'))
      ) {
        const name = state.agents.find((a) => a.id === d.agentId)?.name || 'Your teammate';
        const desktop = (window as any).agentdeskDesktop;
        if (desktop)
          void desktop.notify(
            name + (d.status === 'error' ? ' needs attention.' : ' finished working.'),
            state.settings.preview
              ? reply?.text.slice(0, 180) || 'Open workspace'
              : 'Open workspace',
          );
        else
          new Notification(
            name + (d.status === 'error' ? ' needs attention.' : ' finished working.'),
            {
              body: state.settings.preview
                ? reply?.text.slice(0, 180)
                : 'Open AgentDesk to see the reply.',
            },
          );
      }
    }
  });
  return (
    <AuthGate>
      <div
        class="app"
        data-compact={snapshot()?.settings.compactActions !== false}
        data-bubbles={snapshot()?.settings.bubbleStyle || 'Solid'}
        style={{
          '--accent':
            appearance().palette?.accent || snapshot()?.settings.accent || 'var(--accent-primary)',
        }}
      >
        <DiskAlertBanner />
        <Show when={!settings()}>
          <PendingQuestionTabs onOpen={openQuestion} />
        </Show>
        <nav class="page-rail" aria-label={tr('m9046da16aea9')}>
          <button
            class="brand-mark"
            aria-disabled={
              page() === 'Agents' && editor() === undefined && !panel() ? 'true' : undefined
            }
            title={
              page() === 'Agents' && editor() === undefined && !panel()
                ? tr('navHere')
                : tr('m5b6a58f5aedb')
            }
            onClick={() => {
              if (page() === 'Agents' && editor() === undefined && !panel()) return;
              navigate('Agents');
              setEditor(undefined);
              setPanel('');
            }}
            aria-current={page() === 'Agents' && editor() !== null ? 'page' : undefined}
            aria-label={tr('m3c62082f429d')}
          >
            <Logo />
          </button>
          <div class="rail-group">
            <For each={pages}>
              {(p) => (
                <button
                  class={`rail-button ${page() === p.name ? 'selected' : ''}`}
                  aria-label={label(p.name)}
                  aria-current={page() === p.name ? 'page' : undefined}
                  aria-disabled={page() === p.name ? 'true' : undefined}
                  title={page() === p.name ? `${label(p.name)}. ${tr('navHere')}` : label(p.name)}
                  onClick={() => {
                    if (page() !== p.name) navigate(p.name);
                  }}
                >
                  <Icon name={p.icon} size="var(--size-20px)" />
                  <span class="rail-tooltip">{label(p.name)}</span>
                </button>
              )}
            </For>
            <div class="rail-more">
              <IconButton
                icon="more"
                label={tr('m0418cd51e53f')}
                active={more()}
                onClick={(e?: MouseEvent) => toggleMore(e?.currentTarget)}
              />
              <Show when={more()}>
                <div class="dropdown rail-dropdown" style={`z-index: ${placedLayer('menu')}`}>
                  <For
                    each={
                      [
                        'Workflows',
                        'Threads',
                        'Schedule',
                        'Usage',
                        'Library',
                        'Dashboard',
                        'Providers',
                        'CRM',
                        'Email',
                        'Memories',
                        'Vault',
                        'Team',
                        'Credits',
                        'Network',
                      ] as Page[]
                    }
                  >
                    {(p) => <button onClick={() => navigate(p)}>{displayLabel(p)}</button>}
                  </For>
                </div>
              </Show>
            </div>
          </div>
          <div class="rail-bottom">
            <For
              each={snapshot()?.providers.filter(
                (p) => remainingShare(p.limits, limitNow()) !== undefined,
              )}
            >
              {(provider) => (
                <button
                  class="usage-ring reported-limit"
                  style={{
                    '--remaining-share':
                      String((remainingShare(provider.limits, limitNow()) || 0) * 100) + '%',
                  }}
                  aria-label={
                    provider.name +
                    ': ' +
                    Math.round((remainingShare(provider.limits, limitNow()) || 0) * 100) +
                    '% ' +
                    tr('r14Remaining')
                  }
                  title={provider.name}
                  onClick={() => navigate('Usage')}
                >
                  <span>
                    {Math.round((remainingShare(provider.limits, limitNow()) || 0) * 100)}%
                  </span>
                </button>
              )}
            </For>
            <IconButton
              icon="market"
              label={tr('mc608981d8d68')}
              active={page() === 'Marketplace'}
              onClick={() => navigate('Marketplace')}
            />
            <IconButton
              icon="help"
              label={tr('m7b145a5d2b6e')}
              onClick={(e?: MouseEvent) => toggleTopMenu('help', e?.currentTarget)}
            />
            <IconButton
              icon="settings"
              label={tr('m74a883a037bc')}
              active={settings()}
              onClick={() => {
                setSettingsLocal(false);
                setSettings(true);
              }}
            />
            <button
              class="profile-square"
              aria-label={tr('m5ebc59145b59')}
              onClick={(e?: MouseEvent) => toggleTopMenu('server', e?.currentTarget)}
            >
              <span class="server-square orange" />
            </button>
          </div>
        </nav>
        <Show when={menu() === 'help'}>
          <div class="dropdown help-menu" style={`z-index: ${placedLayer('menu')}`}>
            <For
              each={[
                'Full changelog',
                'Guides',
                'What are credits?',
                'Join the community',
                'Report a problem',
                'Send feedback',
                'Keyboard shortcuts',
              ]}
            >
              {(item) => (
                <button
                  disabled={item === 'Join the community'}
                  title={item === 'Join the community' ? tr('m129471912741') : undefined}
                  onClick={() => {
                    if (item === 'Keyboard shortcuts') notify(tr('m2c7a17a4ca5a'));
                    else {
                      const topic =
                        item === 'Full changelog'
                          ? 'changelog'
                          : item === 'Guides'
                            ? 'guide'
                            : item === 'What are credits?'
                              ? 'credits'
                              : 'diagnostics';
                      void command('help.read', { topic })
                        .then((r) => setHelpText(r.text))
                        .catch((e) => notify(e.message));
                    }
                    setMenu('');
                  }}
                >
                  <Icon name={item === 'Guides' ? 'library' : 'help'} size="var(--size-15px)" />
                  {displayLabel(item)}
                </button>
              )}
            </For>
          </div>
        </Show>
        <Show when={menu() === 'server'}>
          <div class="dropdown server-menu" style={`z-index: ${placedLayer('menu')}`}>
            <div class="server-credit-preview">
              <span>
                {tr('madab5b45f906')}
                <strong>{tr('mca1844969742')}</strong>
              </span>
              <button
                onClick={() => {
                  navigate('Credits');
                  setMenu('');
                }}
              >
                <Icon name="sparkles" size="var(--size-15px)" />
                {tr('mfd70f8c19e46')}
                <span>{tr('m324b134f57c7')}</span>
              </button>
            </div>
            <span class="menu-label">{tr('m68d7beb6df59')}</span>
            <button onClick={() => setMenu('')}>
              <Icon name="check" size="var(--size-14px)" />
              <span class="server-square orange" />
              {tr('ma15ca5cd809e')}
              <Icon name="right" size="var(--size-12px)" />
            </button>
            <button
              onClick={() => {
                navigate('Team');
                setMenu('');
              }}
            >
              {tr('m8667e211a747')}
            </button>
            <button
              onClick={() => {
                setSettingsLocal(true);
                setSettings(true);
                setMenu('');
              }}
            >
              <Icon name="monitor" size="var(--size-15px)" />
              {tr('m3e8fb11efc9e')}
            </button>
            <button disabled title={tr('mc934bff27f93')}>
              <Icon name="eye" size="var(--size-15px)" />
              {tr('mde506801e835')}
            </button>
            <button
              onClick={() => {
                setServerRail(!serverRail());
                setMenu('');
              }}
            >
              {tr('m45af589decfe')}
              <span>{serverRail() ? tr('m5ca619d4b608') : tr('m3e79843428e3')}</span>
            </button>
          </div>
        </Show>
        <Show when={serverRail()}>
          <aside class="server-rail" aria-label={tr('m68d7beb6df59')}>
            <button title={tr('m8c31e6e72230')} class="active" onClick={() => navigate('Agents')}>
              <span class="server-square orange" />
            </button>
            <button title={tr('m8667e211a747')} onClick={() => navigate('Team')}>
              <Icon name="plus" size="var(--size-16px)" />
            </button>
          </aside>
        </Show>
        <Show when={sidebar() && ['Agents', 'Threads'].includes(page())}>
          <aside
            class="sidebar"
            classList={{ 'mobile-open': sidebar(), 'compact-sidebar': compactSidebar() }}
          >
            <button class="workspace-switch" onClick={() => notify(tr('ma96a5d43f783'))}>
              <span class="workspace-logo">
                {tr('mca978112ca1b')}
                <span>✳</span>
              </span>
              <span>
                {snapshot()?.settings.workspaceName || tr('me8fdcda0f7d4')}
                <small>
                  <span class="status-dot" />
                  {tr('m136977e68de3')}
                </small>
              </span>
              <Icon name="down" size="var(--size-14px)" />
            </button>
            <div class="sidebar-heading">
              <h1>{tr('m87bb59ba2f92')}</h1>
              <div>
                <IconButton
                  icon="sliders"
                  label={tr('mf1feb399369e')}
                  onClick={() => setMenu(menu() === 'filter' ? '' : 'filter')}
                />
                <IconButton
                  icon="plus"
                  label={tr('mdb18382a249e')}
                  onClick={() => setMenu(menu() === 'new' ? '' : 'new')}
                />
              </div>
              <Show when={menu() === 'new'}>
                <div class="dropdown sidebar-menu">
                  <button
                    onClick={() => {
                      setEditor(null);
                      setPage('Agents');
                      setMenu('');
                    }}
                  >
                    <Icon name="bot" size="var(--size-16px)" />
                    {tr('m98a23e6db343')}
                    <kbd>{tr('m28587fe37507')}</kbd>
                  </button>
                  <button
                    onClick={() => {
                      setFolderPreview(true);
                      setMenu('');
                    }}
                  >
                    <Icon name="folder" size="var(--size-16px)" />
                    {tr('mcf28f49ec597')}
                  </button>
                  <button
                    onClick={() => {
                      setChannelEditor(true);
                      setMenu('');
                    }}
                  >
                    <Icon name="hash" size="var(--size-16px)" />
                    {tr('mce76c3421007')}
                  </button>
                </div>
              </Show>
              <Show when={menu() === 'filter'}>
                <div class="dropdown sidebar-menu">
                  <span class="menu-label">{tr('ma7edc4b6840f')}</span>
                  <For each={['All chats', 'Agents', 'Channels', 'Unread', 'Working', 'Hidden']}>
                    {(f) => (
                      <button
                        onClick={() => {
                          setFilter(f);
                          setMenu('');
                        }}
                      >
                        {displayLabel(f)}
                        {filter() === f && <Icon name="check" size="var(--size-14px)" />}
                      </button>
                    )}
                  </For>
                  <span class="menu-label">{tr('mbec69036aa27')}</span>
                  <For each={['Manual', 'Recent activity']}>
                    {(s) => (
                      <button
                        onClick={() => {
                          setSort(s);
                          setMenu('');
                        }}
                      >
                        {displayLabel(s)}
                        {sort() === s && <Icon name="check" size="var(--size-14px)" />}
                      </button>
                    )}
                  </For>
                </div>
              </Show>
            </div>
            <label class="sidebar-search">
              <Icon name="search" size="var(--size-15px)" />
              <input
                placeholder={tr('m49c266baaaa7')}
                aria-label={tr('m02a39c4adce0')}
                value={search()}
                onInput={(e) => setSearch(e.currentTarget.value)}
              />
              <kbd>{tr('m8296d6201abf')}</kbd>
            </label>
            <div class="sidebar-tabs">
              <button classList={{ active: tab() === 'All' }} onClick={() => setTab('All')}>
                {tr('m6b2fd69ca13a')}
                <span>{snapshot()?.agents.filter((a) => !a.hidden).length || 0}</span>
              </button>
              <button classList={{ active: tab() === 'Unread' }} onClick={() => setTab('Unread')}>
                {tr('mb4e02989ab26')}
                <span>{snapshot()?.agents.filter((a) => a.unread).length || 0}</span>
              </button>
              <button
                classList={{ active: tab() === 'Needs you' }}
                onClick={() => setTab('Needs you')}
              >
                {tr('r16NeedsYou')}
                <span>{pendingQuestions().length}</span>
              </button>
              <IconButton
                icon="sliders"
                label={tr('md9d9d70aa387')}
                onClick={() => setMenu(menu() === 'tabs' ? '' : 'tabs')}
              />
              <Show when={menu() === 'tabs'}>
                <div class="dropdown tabs-menu">
                  <button
                    onClick={() => {
                      setSavedTabsOpen(true);
                      setMenu('');
                    }}
                  >
                    <Icon name="check" size="var(--size-14px)" />
                    {tr('ma2176eef95dd')}
                  </button>
                </div>
              </Show>
            </div>
            <For each={userPreferences()?.tabs}>
              {(t, index) => (
                <button
                  draggable="true"
                  onDragStart={(e) =>
                    e.dataTransfer?.setData('application/x-agentdesk-tab', String(index()))
                  }
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={async (e) => {
                    e.preventDefault();
                    const raw = e.dataTransfer?.getData('application/x-agentdesk-tab');
                    if (!raw) return;
                    const from = Number(raw),
                      tabs = [...(userPreferences()?.tabs || [])];
                    if (
                      !Number.isInteger(from) ||
                      from < 0 ||
                      from >= tabs.length ||
                      from === index()
                    )
                      return;
                    const [item] = tabs.splice(from, 1);
                    tabs.splice(index(), 0, item);
                    const r = await act('user.preferences', { value: { tabs } });
                    if (r) setUserPreferences(r);
                  }}

                  class="subtle small"
                  onClick={() => {
                    setFilter(t.filter);
                    setSearch(t.query || '');
                  }}
                >
                  {t.name}
                </button>
              )}
            </For>
            <Show when={compactSidebar()}>
              <button
                class="compact-search"
                aria-label={tr('mf9f7420ad71e')}
                onClick={() => {
                  setCompactSidebar(false);
                  queueMicrotask(() =>
                    document
                      .querySelector<HTMLInputElement>('[aria-label="Search chats"]')
                      ?.focus(),
                  );
                }}
              >
                <Icon name="search" size="var(--size-16px)" />
              </button>
            </Show>
            <div class="chat-list">
              <Show when={snapshot()?.folders.length}>
                <label class="field">
                  {tr('md0de3968ef8e')}
                  <select
                    value={folderFilter()}
                    onChange={(e) => setFolderFilter(e.currentTarget.value)}
                  >
                    <option value="">{tr('m226fd0e51f77')}</option>
                    <For each={snapshot()?.folders}>
                      {(f) => <option value={f.id}>{f.name}</option>}
                    </For>
                  </select>
                </label>
              </Show>
              <div class="group-label">
                <Icon name="down" size="var(--size-12px)" />
                {filter() === 'Hidden'
                  ? tr('m7e6fefff0f0a')
                  : filter() === 'Working'
                    ? tr('ma92f0449a9f7')
                    : tr('mdbb848d64324')}
                <span>{agents().length}</span>
              </div>
              <For each={agents().filter((a) => filter() !== 'Channels')}>
                {(a) => (
                  <div
                    draggable={
                      sort() === 'Manual' && ['owner', 'admin'].includes(identity()?.role || '')
                    }
                    onDragStart={(e) =>
                      e.dataTransfer?.setData('application/x-agentdesk-agent', a.id)
                    }
                    onDragOver={(e) => {
                      if (sort() === 'Manual') e.preventDefault();
                    }}
                    onDrop={async (e) => {
                      e.preventDefault();
                      if (sort() !== 'Manual') return;
                      const source = e.dataTransfer?.getData('application/x-agentdesk-agent');
                      const rows = [...(snapshot()?.agents || [])].sort(
                        (a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt),
                      );
                      const from = rows.findIndex((r) => r.id === source),
                        to = rows.findIndex((r) => r.id === a.id);
                      if (from < 0 || to < 0 || from === to) return;
                      const [item] = rows.splice(from, 1);
                      rows.splice(to, 0, item);
                      await act('item.reorder', { kind: 'agents', ids: rows.map((r) => r.id) });
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setMenu(a.id);
                    }}
                    class={`agent-row ${selected() === a.id && page() === 'Agents' ? 'selected' : ''}`}
                  >
                    <button
                      class="agent-hit"
                      aria-label={tr('m863533cb89d4', { v0: a.name })}
                      title={a.name}
                      onClick={() => openAgent(a.id)}
                    >
                      <Avatar
                        finish={a.avatarStyle}
                        eyes={a.avatarEyes}
                        id={a.id}
                        hue={a.hue}
                        shape={a.shape}
                        size="var(--size-38px)"
                        status={a.status}
                      />
                      <span>
                        <strong>
                          {a.name}
                          {a.pinned && <Icon name="pin" size="var(--size-10px)" />}
                        </strong>
                        <small>
                          {a.status === 'working'
                            ? tr('m6a7c277bdc6e')
                            : sidebarPreview(
                                snapshot()?.messages || [],
                                snapshot()?.deliveries || [],
                                a.id,
                                snapshot()?.settings.responseStyle,
                              ) || tr('mf42e0f66017d')}
                        </small>
                      </span>
                      <Show when={pendingQuestions(a.id).length}>
                        <span class="needs-you-badge" aria-label={tr('r16NeedsYou')}>
                          {pendingQuestions(a.id).length}
                        </span>
                      </Show>
                      {a.unread && <i class="unread-dot" />}
                    </button>
                    <button
                      class="row-more"
                      aria-label={tr('m3e30ba405229', { v0: a.name })}
                      onClick={() => setMenu(menu() === a.id ? '' : a.id)}
                    >
                      <Icon name="more" size="var(--size-16px)" />
                    </button>
                    <Show when={menu() === a.id}>
                      <div class="dropdown row-menu">
                        <button
                          onClick={async () => {
                            const t = await act('thread.create', {
                              agentId: a.id,
                              name: 'New thread',
                            });
                            if (t) openThread(a.id, t.id);
                            setMenu('');
                          }}
                        >
                          <Icon name="branch" size="var(--size-14px)" />
                          {tr('m73d023a30e4e')}
                        </button>
                        <button
                          onClick={() =>
                            window.open('/?agent=' + a.id, '_blank', 'noopener,noreferrer')
                          }
                        >
                          <Icon name="external" size="var(--size-14px)" />
                          {tr('m2f0cf49dfa88')}
                        </button>
                        <button
                          onClick={() => {
                            editAgent(a);
                            setMenu('');
                          }}
                        >
                          <Icon name="edit" size="var(--size-14px)" />
                          {tr('m6ff5e7a9477a')}
                        </button>
                        <button
                          onClick={() => {
                            void act('agent.duplicate', { id: a.id });
                            setMenu('');
                          }}
                        >
                          <Icon name="copy" size="var(--size-14px)" />
                          {tr('m3a91c2aff197')}
                        </button>
                        <button
                          onClick={() => {
                            void act('agent.update', { id: a.id, pinned: !a.pinned });
                            setMenu('');
                          }}
                        >
                          <Icon name="pin" size="var(--size-14px)" />
                          {a.pinned ? tr('mee3c71613054') : tr('mff1cee744146')}
                        </button>
                        <button
                          onClick={() => {
                            void act('agent.update', { id: a.id, unread: !a.unread });
                            setMenu('');
                          }}
                        >
                          <Icon name="read" size="var(--size-14px)" />
                          {tr('mbbeea75aee99')}
                          {a.unread ? tr('m3316348dbadf') : tr('m2cc1c371db10')}
                        </button>
                        <button
                          onClick={() => {
                            void act('agent.update', { id: a.id, hidden: !a.hidden });
                            setMenu('');
                          }}
                        >
                          <Icon name="eye" size="var(--size-14px)" />
                          {a.hidden ? tr('mb9b1dba0ee45') : tr('m2add71fc2245')}
                        </button>
                        <button
                          class="danger"
                          onClick={() => {
                            setMenu('delete-' + a.id);
                          }}
                        >
                          <Icon name="trash" size="var(--size-14px)" />
                          {tr('m602cc4da981d')}
                        </button>
                      </div>
                    </Show>
                  </div>
                )}
              </For>
              <Show
                when={
                  tab() !== 'Needs you' &&
                  !['Agents', 'Working', 'Unread', 'Hidden'].includes(filter())
                }
              >
                <div class="group-label channel-group">
                  <Icon name="down" size="var(--size-12px)" />
                  {tr('m4c8906cf76f5')}
                  <IconButton
                    icon="plus"
                    label={tr('mce76c3421007')}
                    onClick={() => setChannelEditor(true)}
                  />
                </div>
                <For
                  each={snapshot()
                    ?.channels.filter(
                      (c) =>
                        (!folderFilter() || c.folder === folderFilter()) &&
                        !c.archived &&
                        c.name.toLowerCase().includes(search().toLowerCase()),
                    )
                    .sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt))}
                >
                  {(c) => (
                    <div class={`channel-row ${conversationId() === c.id ? 'selected' : ''}`}>
                      <button onClick={() => openChannel(c.id)}>
                        <Icon name="hash" size="var(--size-17px)" />
                        <span>{c.name}</span>
                        <small>{c.agentIds.length}</small>
                      </button>
                      <IconButton
                        icon="folder"
                        label={tr('mc6d3b4e7c861', { v0: c.name })}
                        onClick={() => void act('channel.archive', { id: c.id, archived: true })}
                      />
                    </div>
                  )}
                </For>
              </Show>
              <Show when={!agents().length}>
                <div class="sidebar-empty">
                  <Icon name="chat" size="var(--size-24px)" />
                  <p>
                    {search() || tab() !== 'All' || filter() !== 'All chats'
                      ? tr('m884e655a3eca')
                      : tr('md449e9d89832')}
                  </p>
                  <button
                    onClick={() => {
                      if (search() || tab() !== 'All' || filter() !== 'All chats') {
                        setSearch('');
                        setFilter('All chats');
                        setTab('All');
                      } else {
                        setPage('Agents');
                        setEditor(null);
                      }
                    }}
                  >
                    {search() || tab() !== 'All' || filter() !== 'All chats'
                      ? tr('m7179ea0035fc')
                      : tr('m88dcddea044f')}
                    <Icon name="arrow" size="var(--size-13px)" />
                  </button>
                </div>
              </Show>
            </div>
            <div class="sidebar-footer">
              <div class="update-strip">
                <span>{tr('ma8781d9de573')}</span>
                <button
                  onClick={() => {
                    setSettingsLocal(false);
                    setSettingsTab('Updates');
                    setSettings(true);
                  }}
                >
                  <Icon name="download" size="var(--size-12px)" />
                  {tr('md6eafe823591')}
                </button>
              </div>
            </div>
            <button
              class="sidebar-mobile-close"
              aria-label={tr('m041aefc44394')}
              onClick={() => {
                setSidebar(false);
                setMenu('');
              }}
            >
              <Icon name="close" size="var(--size-14px)" />
              {tr('m041aefc44394')}
            </button>
          </aside>
        </Show>
        <main class="main">
          <header class="topbar">
            <div class="breadcrumbs">
              <IconButton
                icon="sidebar"
                label={tr('m041aefc44394')}
                onClick={() => {
                  if (page() !== 'Agents') {
                    setPage('Agents');
                    setSidebar(true);
                    return;
                  }
                  if (window.innerWidth <= 700) setSidebar(!sidebar());
                  else {
                    setSidebar(true);
                    setCompactSidebar(!compactSidebar());
                  }
                }}
              />
              <span>{tr('m87bb59ba2f92')}</span>
              <Icon name="right" size="var(--size-12px)" />
              <strong>{label(page())}</strong>
            </div>
            <div class="topbar-right">
              <Badge>{tr('mc285042f32e5')}</Badge>
              <span class="top-divider" />
              <button class="text-button" onClick={() => navigate('Team')}>
                <Icon name="users" size="var(--size-14px)" />
                {tr('m0e6d043033bc')}
              </button>
            </div>
          </header>
          <Show when={connection() === 'offline'}>
            <div class="connection-banner">{tr('mfe8d9401fe03')}</div>
          </Show>
          <Show
            when={page() === 'Agents'}
            fallback={<WorkspacePages page={page()} onThread={openThread} onAgent={openAgent} />}
          >
            <Show
              when={agent() && editor() !== null}
              fallback={
                <Show
                  when={started() || !!snapshot()?.agents.length}
                  fallback={
                    <Onboarding
                      onStart={start}
                      onProviders={() => {
                        start();
                        navigate('Providers');
                      }}
                    />
                  }
                >
                  <AgentEditor
                    onClose={() => {
                      // Batch 25 C3: with no agent selected this editor is the page, so Cancel
                      // leaves it: open the first agent, or return to onboarding when there is none.
                      const first = snapshot()?.agents[0];
                      if (first) {
                        openAgent(first.id);
                        return;
                      }
                      localStorage.removeItem('agentdesk:started');
                      setStarted(false);
                    }}
                    onCreated={openAgent}
                  />
                </Show>
              }
            >
              <div class="conversation-body">
                <Conversation
                  agent={agent()!}
                  conversationId={conversationId() || undefined}
                  title={channel()?.name}
                  browserOpen={panel() === 'Browser'}
                  launcherOpen={panel() === 'Launcher'}
                  settingsOpen={panel() === 'Agent settings' && editor()?.id === agent()?.id}
                  onEdit={() => {
                    if (panel() === 'Agent settings' && editor()?.id === agent()?.id) {
                      setEditor(undefined);
                      setPanel('');
                    } else editAgent(agent());
                  }}
                  onPanel={(name) => {
                    if (name.startsWith('thread:')) setConversationId(name.slice(7));
                    else setPanel(name);
                  }}
                  onAgent={openAgent}
                />
                <Show
                  when={['Agent settings', 'Skills'].includes(panel()) ? editor() : undefined}
                  keyed
                >
                  {(editingAgent) => (
                    <AgentEditor
                      agent={editingAgent}
                      registerFlush={(flush) => (flushEditor = flush)}
                      onClose={() => {
                        setEditor(undefined);
                        setPanel('');
                      }}
                      onCreated={openAgent}
                      onPanel={(name) => {
                        if (name !== 'Skills') setEditor(undefined);
                        setPanel(name);
                      }}
                    />
                  )}
                </Show>
                <Show when={panel() === 'Skills' && editor()?.id}>
                  <SkillsDialog agentId={agent()!.id} onClose={() => setPanel('Agent settings')} />
                </Show>
                <Show
                  when={
                    panel() &&
                    panel() !== 'Agent settings' &&
                    !(panel() === 'Skills' && editor()?.id)
                  }
                >
                  <SidePanel
                    conversationId={conversationId() || undefined}
                    agent={agent()!}
                    tab={panel()}
                    onTab={setPanel}
                    onClose={() => setPanel('')}
                    onEdit={() => editAgent(agent())}
                    onThread={setConversationId}
                  />
                </Show>
              </div>
            </Show>
          </Show>
        </main>
        <aside
          class="agent-dock"
          tabIndex={dock().autoHide ? 0 : undefined}
          hidden={!dock().show}
          style={{
            '--surface-dock-width': `${Math.max(42, dock().size + 12)}px`,
            order: dock().edge === 'left' ? '-1' : '0',
          }}
          classList={{
            'dock-autohide': dock().autoHide,
            'dock-edge-strip': dock().edgeStrip,
            'surface-question':
              dock().edgeStrip && surfaceEvents().some((e) => e.kind === 'question'),
          }}
          aria-label={tr('m143ef7a6989f')}
        >
          <div class="dock-top">
            <Icon name="panel" size="var(--size-17px)" />
          </div>
          <For
            each={snapshot()
              ?.agents.filter(
                (a) =>
                  !a.hidden &&
                  (!dock().excluded.includes(a.id) ||
                    (dock().unread && a.unread) ||
                    (dock().finished &&
                      surfaceEvents().some((e) => e.agentId === a.id && e.kind === 'finished'))),
              )
              .slice(0, 8)}
          >
            {(a) => (
              <button
                data-working={workingSignal(snapshot()?.settings.responseStyle, a.status)}
                data-needs-you={surfaceEvents().some(
                  (e) => e.agentId === a.id && e.kind === 'question',
                )}
                data-finished={
                  dock().finished &&
                  surfaceEvents().some((e) => e.agentId === a.id && e.kind === 'finished')
                }
                classList={{ selected: selected() === a.id }}
                title={a.name}
                aria-label={tr('m80e36294c8a0', { v0: a.name })}
                onClick={() => openAgent(a.id)}
              >
                <Avatar
                  finish={a.avatarStyle}
                  eyes={a.avatarEyes}
                  id={a.id}
                  hue={a.hue}
                  shape={a.shape}
                  size={`${dock().size}px`}
                />
              </button>
            )}
          </For>
          <IconButton
            icon="plus"
            label={tr('md3e039d4537a')}
            onClick={() => {
              setPage('Agents');
              setEditor(null);
              setPanel('');
            }}
          />
          <div class="dock-bottom">
            <span class="status-dot" />
          </div>
        </aside>
        <Show when={folderPreview()}>
          <Organization onClose={() => setFolderPreview(false)} />
        </Show>
        <Show when={channelEditor()}>
          <ChannelEditor onClose={() => setChannelEditor(false)} onCreated={openChannel} />
        </Show>
        <Show when={menu().startsWith('delete-')}>
          <Modal
            title={tr('mf494a72d175d')}
            description={tr('m64d19d830846')}
            onClose={() => setMenu('')}
          >
            <footer class="modal-footer">
              <button class="subtle" onClick={() => setMenu('')}>
                {tr('m68ce9989f989')}
              </button>
              <button
                class="danger-button"
                onClick={async () => {
                  await act('agent.delete', { id: menu().slice(7) });
                  setMenu('');
                  setSelected('');
                }}
              >
                {tr('m602cc4da981d')}
              </button>
            </footer>
          </Modal>
        </Show>
        <Show when={helpText()}>
          <Modal title={tr('me574ec5fe199')} onClose={() => setHelpText('')}>
            <pre class="mail-plain">{helpText()}</pre>
          </Modal>
        </Show>
        <Show when={savedTabsOpen()}>
          <Modal title={tr('m19c4dd633e84')} onClose={() => setSavedTabsOpen(false)}>
            <UserControls section="tabs" />
          </Modal>
        </Show>
        <Show when={settings()}>
          <Settings
            initialTab={settingsTab()}
            initialLocal={settingsLocal()}
            questionTabs={<PendingQuestionTabs onOpen={openQuestion} />}
            onClose={() => {
              setSettings(false);
              setSettingsTab('General');
            }}
            onPage={navigate}
          />
        </Show>
        <Show when={toast()}>
          <div class="toast" role="status">
            <Icon name="sparkles" size="var(--size-17px)" />
            <span>{toast()}</span>
            <IconButton icon="close" label={tr('mb7bb3f342402')} onClick={() => setToast('')} />
          </div>
        </Show>
      </div>
    </AuthGate>
  );
}
