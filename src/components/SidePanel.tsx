import { createSignal, createEffect, on, onCleanup, For, Show } from 'solid-js';
import { snapshot, act, command, notify } from '../api';
import type { Agent } from '../../shared/types';
import Avatar from './Avatar';
import Icon from './Icon';
import { IconButton, Empty, Badge, Modal, Toggle } from './UI';
import { SkillsDialog, Memories } from './Knowledge';
export default function SidePanel(props: {
  agent: Agent;
  tab: string;
  onTab: (tab: string) => void;
  onClose: () => void;
  onEdit: () => void;
  onThread: (id: string) => void;
}) {
  const [expanded, setExpanded] = createSignal(false);
  return (
    <aside
      role={expanded() ? 'dialog' : undefined}
      aria-modal={expanded() ? true : undefined}
      aria-label={expanded() ? 'Expanded browser' : undefined}
      class={`side-panel ${props.tab === 'Browser' ? 'browser-panel' : props.tab === 'Terminal' ? 'terminal-panel' : ''} ${expanded() && props.tab === 'Browser' ? 'browser-expanded' : ''}`}
    >
      <header>
        <div class="panel-tabs">
          <For each={['Browser', 'Files', 'Threads', 'Terminal', 'Settings']}>
            {(t) => (
              <button classList={{ active: props.tab === t }} onClick={() => props.onTab(t)}>
                {t}
              </button>
            )}
          </For>
        </div>
        <Show when={props.tab === 'Browser'}>
          <IconButton
            icon={expanded() ? 'back' : 'maximize'}
            label={expanded() ? 'Back to chat' : 'Expand browser'}
            onClick={() => setExpanded(!expanded())}
          />
        </Show>
        <IconButton icon="close" label="Close side panel" onClick={props.onClose} />
      </header>
      <Show when={props.tab === 'Launcher'}>
        <div class="side-panel-launcher">
          <For each={['Browser', 'Files', 'Threads', 'Terminal', 'Agent settings']}>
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
                Open {name}
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.tab === 'Terminal'}>
        <div class="terminal-preview">
          <header>
            <strong>Terminal</strong>
            <button disabled aria-label="New terminal">
              <Icon name="plus" />
            </button>
            <button disabled aria-label="Expand terminal">
              <Icon name="maximize" />
            </button>
            <button disabled aria-label="Split terminal">
              <Icon name="panel" />
            </button>
          </header>
          <div>
            <span>$</span>
            <small>Coming soon · Host shell execution is disabled.</small>
          </div>
        </div>
      </Show>
      <Show when={props.tab === 'Browser'}>
        <BrowserPane agent={props.agent} />
      </Show>
      <Show when={props.tab === 'Files'}>
        <div class="panel-scroll">
          <div class="notice">
            Workspace files stay on the host. Conversation attachments are available below.
          </div>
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
            <Empty
              icon="folder"
              title="Nothing here yet"
              description="Attach a file in this agent’s chat to keep it close."
            />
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
            New thread
          </button>
          <For each={snapshot()?.threads.filter((t) => t.agentId === props.agent.id)}>
            {(t) => (
              <div class="panel-thread">
                <button onClick={() => props.onThread(t.id)}>
                  <Icon name="branch" size="var(--size-14px)" />
                  {t.name}
                </button>
                <Badge>{t.archived ? 'Archived' : 'Active'}</Badge>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.tab === 'Skills'}>
        <SkillsDialog agentId={props.agent.id} onClose={props.onClose} />
      </Show>
      <Show when={props.tab === 'Memories'}>
        <Memories />
      </Show>
      <Show when={props.tab === 'Folders'}>
        <div class="panel-scroll folder-access-preview">
          <h2>Folders</h2>
          <div class="notice">
            <Icon name="shield" />
            Host-folder access is Coming soon. Conversation attachments do not grant filesystem
            access.
          </div>
          <h3>Always included</h3>
          <div class="preview-group">
            <For each={['Workspace folder', 'Shared folder']}>
              {(label) => (
                <div class="preview-row">
                  <Icon name="folder" />
                  <span>
                    <strong>{label}</strong>
                    <small>Coming soon · No access granted</small>
                  </span>
                </div>
              )}
            </For>
          </div>
          <h3>Added</h3>
          <button class="subtle full-width" disabled>
            <Icon name="plus" />
            Add folder… · Coming soon
          </button>
          <h3>Excluded</h3>
          <button class="subtle full-width" disabled>
            <Icon name="plus" />
            Exclude folder… · Coming soon
          </button>
        </div>
      </Show>
      <Show when={props.tab === 'Routines'}>
        <div class="panel-scroll agent-routines-preview">
          <header>
            <h2>Routines</h2>
            <IconButton icon="plus" label="Create routine in side panel · Coming soon" disabled />
          </header>
          <Show
            when={snapshot()?.routines.some((r) => r.agentId === props.agent.id)}
            fallback={<p>No routines yet.</p>}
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
                  <Badge>{routine.enabled ? 'Enabled' : 'Disabled'}</Badge>
                </div>
              )}
            </For>
          </Show>
          <small>Manage routines on the Schedule page. Inline creation is Coming soon.</small>
        </div>
      </Show>
      <Show when={props.tab === 'Advanced'}>
        <div class="panel-scroll agent-advanced-preview">
          <h2>Advanced</h2>
          <div class="preview-group">
            <div class="preview-row">
              <span>
                <strong>While working</strong>
                <small>Native steering preferences · Coming soon</small>
              </span>
              <button class="subtle small" disabled>
                App default
              </button>
            </div>
            <div class="preview-row">
              <span>
                <strong>Browser profile</strong>
                <small>One isolated ephemeral context per agent.</small>
              </span>
              <Badge>Isolated</Badge>
            </div>
            <div class="preview-row">
              <span>
                <strong>Working directory</strong>
                <small>Managed on this host. Host-folder access is Coming soon.</small>
              </span>
            </div>
          </div>
          <div class="preview-group">
            <div class="preview-row">
              <span>
                <strong>New chat</strong>
                <small>Create a separate thread. This agent’s setup stays.</small>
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
                Start
              </button>
            </div>
          </div>
          <div class="preview-group">
            <div class="preview-row">
              <span>
                <strong>Delete history</strong>
                <small>Coming soon · Conversation history is not removed here.</small>
              </span>
              <button class="danger-button" disabled>
                Delete
              </button>
            </div>
          </div>
          <For
            each={[
              [
                'Agent starts new chats',
                'Coming soon · Automatic context rotation is unavailable.',
              ],
              [
                'Show the plan before long tasks',
                'Coming soon · Autonomous planning is unavailable.',
              ],
              [
                'Agent memory',
                'Managed through Memories. Native automatic memory controls are Coming soon.',
              ],
            ]}
          >
            {([label, hint]) => (
              <div class="preview-group">
                <div class="preview-row">
                  <span>
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </span>
                  <Toggle label={label} value={false} disabled onChange={() => {}} />
                </div>
              </div>
            )}
          </For>
          <div class="preview-group">
            <div class="preview-row">
              <span>
                <strong>Browser profiles</strong>
                <small>Coming soon · Persistent profile management.</small>
              </span>
              <button class="subtle" disabled>
                Manage
              </button>
            </div>
          </div>
        </div>
      </Show>
      <Show when={props.tab === 'Tables'}>
        <Modal title="Tables" onClose={props.onClose}>
          <Empty
            icon="library"
            title="No tables connected"
            description="Coming soon · Table storage and permissions are unavailable. No records are inferred."
          />
        </Modal>
      </Show>
      <Show when={props.tab === 'Instructions'}>
        <div class="panel-scroll">
          <h2>Instructions</h2>
          <header class="instructions-file-header">
            <Icon name="file" />
            <span>
              <strong>AGENTS.md</strong>
              <small>Managed agent instructions</small>
            </span>
            <Badge>Editable</Badge>
          </header>
          <p>Rules this agent always follows</p>
          <textarea
            aria-label="Agent instructions"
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
          ].includes(props.tab)
        }
      >
        <Empty
          icon="folder"
          title={props.tab}
          description="Coming soon · This capability is not available in the web runtime."
        />
      </Show>
      <Show when={['Settings'].includes(props.tab)}>
        <div class="panel-scroll agent-details">
          <Avatar hue={props.agent.hue} shape={props.agent.shape} size="var(--size-88px)" />
          <h2>{props.agent.name}</h2>
          <p>{props.agent.title}</p>
          <button class="subtle full-width" onClick={props.onEdit}>
            Edit agent
            <Icon name="edit" size="var(--size-13px)" />
          </button>
          <div class="detail-row">
            <span>Provider</span>
            <Badge>{props.agent.provider}</Badge>
          </div>
          <div class="detail-row">
            <span>Model</span>
            <span>{props.agent.model}</span>
          </div>
          <div class="section-heading space">
            <h2>Instructions</h2>
          </div>
          <p class="instruction-preview">
            {props.agent.instructions || 'No custom instructions. A fresh perspective.'}
          </p>
          <div class="section-heading space">
            <h2>Skills</h2>
          </div>
          <For each={snapshot()?.skills.filter((s) => s.agentIds.includes(props.agent.id))}>
            {(s) => (
              <div class="detail-row">
                <span>{s.name}</span>
                <Badge>{s.enabled ? 'Enabled' : 'Paused'}</Badge>
              </div>
            )}
          </For>
        </div>
      </Show>
    </aside>
  );
}
function BrowserPane(props: { agent: Agent }) {
  const [active, setActive] = createSignal('');
  const [address, setAddress] = createSignal('');
  const [image, setImage] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');
  const [text, setText] = createSignal('');
  let currentGeneration = 0;
  const tabs = () => snapshot()?.browserTabs.filter((t) => t.agentId === props.agent.id) || [];
  const tab = () => tabs().find((t) => t.id === active()) || tabs()[0];
  createEffect(
    on(
      () => tab()?.id,
      (id) => {
        if (id) void view(id);
        else setImage('');
      },
    ),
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
                {t.title || 'New page'}
              </button>
              <button
                aria-label={`Close ${t.title}`}
                onClick={async () => {
                  await act('browser.close', { id: t.id });
                  if (active() === t.id) setActive('');
                }}
              >
                <Icon name="close" size="var(--size-10px)" />
              </button>
            </div>
          )}
        </For>
        <IconButton
          icon="plus"
          label="New browser tab"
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
          label="Go back"
          disabled={!tab() || busy()}
          onClick={() => void run('back')}
        />
        <IconButton
          icon="refresh"
          label="Reload page"
          disabled={!tab() || busy()}
          onClick={() => void view()}
        />
        <label>
          <Icon name="lock" size="var(--size-10px)" />
          <input
            aria-label="Browser address"
            required
            placeholder="Search or enter a URL"
            value={address()}
            onInput={(e) => setAddress(e.currentTarget.value)}
          />
        </label>
        <button type="submit" aria-label="Go to address">
          <Icon name="arrow" size="var(--size-13px)" />
        </button>
      </form>
      <Show when={tab()}>
        <div class="browser-status">
          <span class="status-dot" />
          <span>
            {tab()!.takeover ? 'You control this page' : `Browser for ${props.agent.name}`}
          </span>
          <button
            onClick={() =>
              void act('browser.takeover', { id: tab()!.id, takeover: !tab()!.takeover })
            }
          >
            {tab()!.takeover ? 'Return to agent' : 'Take over'}
          </button>
        </div>
      </Show>
      <Show when={error()}>
        <div class="notice error">
          {error()}
          <button onClick={() => void view()}>Retry</button>
        </div>
      </Show>
      <div class="browser-viewport">
        <Show
          when={image()}
          fallback={
            <Empty
              icon="globe"
              title={busy() ? 'Opening a little window…' : 'A little room to explore.'}
              description="Open a real Chromium page. Your agent’s browsing space lives here."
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
                Open playground
                <Icon name="arrow" size="var(--size-13px)" />
              </button>
            </Empty>
          }
        >
          <img
            alt="Live Chromium page screenshot. Click to interact."
            src={image()}
            classList={{ loading: busy() }}
            onClick={(e) => {
              if (busy() || !tab()?.takeover) {
                if (!tab()?.takeover) notify('Take over the page to interact.');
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
            aria-label="Type on browser page"
            placeholder="Type into the focused field…"
            value={text()}
            disabled={!tab()?.takeover || busy()}
            onInput={(e) => setText(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                void run('type', { text: text() });
                setText('');
              }
            }}
          />
          <IconButton
            icon="send"
            label="Type on page"
            disabled={!tab()?.takeover || busy()}
            onClick={() => {
              void run('type', { text: text() });
              setText('');
            }}
          />
          <IconButton
            icon="arrow"
            label="Press Enter on page"
            disabled={!tab()?.takeover || busy()}
            onClick={() => void run('press', { key: 'Enter' })}
          />
        </div>
      </Show>
      <div class="browser-footer">
        <Icon name="shield" size="var(--size-11px)" />
        <span>Isolated Chromium · {busy() ? 'Updating…' : 'Snapshot view'}</span>
        <button
          onClick={() =>
            notify('Coming soon · Recording and teach mode require the native runtime.')
          }
        >
          Teach a task
          <Icon name="circle" size="var(--size-10px)" />
        </button>
      </div>
    </div>
  );
}
