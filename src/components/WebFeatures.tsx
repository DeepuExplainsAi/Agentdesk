import { createEffect, createSignal, createResource, onCleanup, For, Show } from 'solid-js';
import {
  act,
  command,
  snapshot,
  notify,
  identity,
  authRequest,
  setIdentity,
  userPreferences,
  setUserPreferences,
} from '../api';
import { Field, Modal } from './UI';
import { downloadText } from './Depth';
import { shortcutActions } from '../../shared/web-contracts';
import { defaultShortcuts, keyChord } from '../../shared/user-behavior';
const parse = (text: string) => {
  try {
    return JSON.parse(text);
  } catch {
    notify('Use valid JSON');
    return undefined;
  }
};
export function FileLibrary(props: { agentId?: string; recent?: boolean; folder?: string }) {
  const [recent, setRecent] = createSignal(props.recent || false),
    [folder, setFolder] = createSignal(props.folder || ''),
    [agent, setAgent] = createSignal(props.agentId || '');
  createEffect(() => {
    setAgent(props.agentId || '');
    setRecent(!!props.recent);
    setFolder(props.folder || '');
  });
  const [files, { refetch }] = createResource(
    () => [recent(), folder(), agent()],
    ([recent, folder, agentId]) =>
      command('library.list', { recent, folder, agentId: agentId || undefined }),
  );
  return (
    <section class="depth-page">
      <h2>Workspace files</h2>
      <div class="form-stack">
        <Field label="Library agent">
          <select value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">All agents</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label="Library folder filter">
          <input value={folder()} onInput={(e) => setFolder(e.currentTarget.value)} />
        </Field>
        <button aria-pressed={recent()} onClick={() => setRecent(!recent())}>
          Recent files (7 days)
        </button>
      </div>
      <p>{files()?.length || 0} files</p>
      <For each={files()}>
        {(f) => (
          <article class="setting-row">
            <span>
              <a href={f.url} download={f.name}>
                {f.name}
              </a>
              <small>
                {f.size} bytes · {f.folder || 'No folder'}
              </small>
            </span>
            <Field label={'Folder for ' + f.name}>
              <input
                value={f.folder}
                onChange={async (e) => {
                  await act('library.folder', {
                    messageId: f.messageId,
                    index: f.index,
                    folder: e.currentTarget.value,
                  });
                  await refetch();
                }}
              />
            </Field>
          </article>
        )}
      </For>
    </section>
  );
}
export function StorageManager() {
  const [data, { refetch }] = createResource(() => command('storage.inspect'));
  const [confirm, setConfirm] = createSignal(false);
  return (
    <section>
      <h2>Storage maintenance</h2>
      <p>
        {data()?.bytes || 0} bytes in {data()?.files || 0} files. Only managed trash and stale
        partial files are eligible; active database, history and secrets are never deleted.
      </p>
      <button onClick={() => void refetch()}>Inspect storage</button>
      <For each={data()?.candidates}>
        {(f) => (
          <p>
            {f.path} · {f.bytes} bytes
          </p>
        )}
      </For>
      <button disabled={!data()?.candidates.length} onClick={() => setConfirm(true)}>
        Review cleanup
      </button>
      <Show when={confirm()}>
        <Modal title="Confirm storage cleanup" onClose={() => setConfirm(false)}>
          <p>
            Delete only the listed {data()?.candidates.length} managed files? Changed or expired
            plans are refused.
          </p>
          <For each={data()?.candidates}>{(f) => <p>{f.path}</p>}</For>
          <button
            onClick={async () => {
              if (await act('storage.cleanup', { confirmation: data().confirmation })) {
                setConfirm(false);
                await refetch();
              }
            }}
          >
            Delete listed files
          </button>
        </Modal>
      </Show>
    </section>
  );
}
export function Tables(props: { agentId?: string }) {
  const [data, { refetch }] = createResource(() =>
    command('table.list', { agentId: props.agentId }),
  );
  const [editing, setEditing] = createSignal<any>();
  const [name, setName] = createSignal(''),
    [cols, setCols] = createSignal('Name,Notes'),
    [rows, setRows] = createSignal('[]'),
    [grants, setGrants] = createSignal('[]');
  const edit = (t?: any) => {
    setEditing(t || {});
    setName(t?.name || '');
    setCols(t?.columns.join(',') || 'Name,Notes');
    setRows(JSON.stringify(t?.rows || [], null, 2));
    setGrants(
      JSON.stringify(
        t?.grants || (props.agentId ? [{ agentId: props.agentId, write: true }] : []),
        null,
        2,
      ),
    );
  };
  return (
    <section class="depth-page">
      <h2>Shared tables</h2>
      <p>
        Explicit per-agent read/write grants. Rows are local data, never automatically interpreted
        as commands.
      </p>
      <button onClick={() => edit()}>New table</button>
      <For each={data()}>
        {(t) => (
          <article class="setting-row">
            <span>
              <strong>{t.name}</strong>
              <small>
                {t.rows.length} rows · {t.columns.join(', ')}
              </small>
            </span>
            <button onClick={() => edit(t)}>Edit table {t.name}</button>
            <button
              onClick={async () => {
                const r = await act('table.csv', { id: t.id, agentId: props.agentId });
                if (r) downloadText(t.name + '.csv', r.csv, 'text/csv');
              }}
            >
              Export table {t.name}
            </button>
            <Field label={'Import CSV into ' + t.name}>
              <input
                type="file"
                accept=".csv"
                onChange={async (e) => {
                  const el = e.currentTarget,
                    f = el.files?.[0];
                  if (f && f.size <= 1000000) {
                    await act('table.csv', {
                      id: t.id,
                      agentId: props.agentId,
                      csv: await f.text(),
                    });
                    await refetch();
                  }
                  el.value = '';
                }}
              />
            </Field>
            <button
              onClick={async () => {
                await act('table.delete', { id: t.id });
                await refetch();
              }}
            >
              Delete table {t.name}
            </button>
          </article>
        )}
      </For>
      <Show when={editing()}>
        <Modal title="Table editor" onClose={() => setEditing(undefined)}>
          <form
            class="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const permission = parse(grants()),
                content = parse(rows());
              if (!permission || !content) return;
              const t = await act('table.save', {
                id: editing().id,
                name: name(),
                columns: cols()
                  .split(',')
                  .map((v) => v.trim()),
                grants: permission,
              });
              if (t && (await act('table.rows', { id: t.id, rows: content }))) {
                setEditing(undefined);
                await refetch();
              }
            }}
          >
            <Field label="Table name">
              <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
            </Field>
            <Field label="Table columns (comma separated)">
              <input required value={cols()} onInput={(e) => setCols(e.currentTarget.value)} />
            </Field>
            <Field label="Table rows JSON">
              <textarea value={rows()} onInput={(e) => setRows(e.currentTarget.value)} />
            </Field>
            <Field label="Table grants JSON">
              <textarea value={grants()} onInput={(e) => setGrants(e.currentTarget.value)} />
            </Field>
            <small>
              Grants: agentId and write true/false. Agent IDs:{' '}
              {snapshot()
                ?.agents.map((a) => a.name + ': ' + a.id)
                .join('; ')}
            </small>
            <button>Save table</button>
          </form>
        </Modal>
      </Show>
    </section>
  );
}
export function Sites() {
  const [data, { refetch }] = createResource(() => command('site.list'));
  const [name, setName] = createSignal(''),
    [agent, setAgent] = createSignal(''),
    [files, setFiles] = createSignal<any[]>([]);
  return (
    <section class="depth-page">
      <h2>Published local sites</h2>
      <p>
        Static files served by this instance under an unguessable link. No public Internet hosting
        claim. Scripts/forms are blocked by an isolated content policy. Limit: 2 MB, 100 files.
      </p>
      <form
        class="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act('site.publish', { name: name(), agentId: agent(), files: files() })) {
            setFiles([]);
            setName('');
            await refetch();
          }
        }}
      >
        <Field label="Site name">
          <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
        </Field>
        <Field label="Publishing agent">
          <select required value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">Choose agent</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label="Static folder files">
          <input
            type="file"
            multiple
            ref={(el) => el.setAttribute('webkitdirectory', '')}
            onChange={async (e) => {
              const all = [...(e.currentTarget.files || [])];
              if (all.length > 100 || all.reduce((n, f) => n + f.size, 0) > 2000000) {
                notify('Folder exceeds site limits');
                return;
              }
              const base = all[0]?.webkitRelativePath.split('/')[0];
              setFiles(
                await Promise.all(
                  all.map(async (f) => ({
                    path: f.webkitRelativePath
                      ? f.webkitRelativePath.slice((base?.length || 0) + 1)
                      : f.name,
                    encoding: 'base64',
                    content: btoa(
                      Array.from(new Uint8Array(await f.arrayBuffer()), (b) =>
                        String.fromCharCode(b),
                      ).join(''),
                    ),
                  })),
                ),
              );
            }}
          />
        </Field>
        <p>{files().length} files selected</p>
        <button disabled={!files().length}>Publish static folder</button>
      </form>
      <For each={data()?.sites}>
        {(site) => (
          <article class="setting-row">
            <span>
              <strong>{site.name}</strong>
              <a href={'/published/' + site.token + '/index.html'} target="_blank" rel="noreferrer">
                Open {site.name}
              </a>
              <small>{site.enabled ? 'Enabled' : 'Disabled'}</small>
            </span>
            <button
              onClick={async () => {
                await act('site.toggle', { id: site.id, enabled: !site.enabled });
                await refetch();
              }}
            >
              {site.enabled ? 'Disable' : 'Enable'} site {site.name}
            </button>
            <button
              onClick={async () => {
                await act('site.delete', { id: site.id });
                await refetch();
              }}
            >
              Delete site {site.name}
            </button>
          </article>
        )}
      </For>
      <details>
        <summary>Site audit</summary>
        <For each={data()?.audit}>
          {(e) => (
            <p>
              {e.action} · {new Date(e.at).toISOString()}
            </p>
          )}
        </For>
      </details>
    </section>
  );
}
export function Connections() {
  const [data, { refetch }] = createResource(() => command('connection.list'));
  const [name, setName] = createSignal(''),
    [kind, setKind] = createSignal('http'),
    [endpoint, setEndpoint] = createSignal(''),
    [args, setArgs] = createSignal('[]'),
    [agent, setAgent] = createSignal(''),
    [credential, setCredential] = createSignal(''),
    [input, setInput] = createSignal(''),
    [result, setResult] = createSignal('');
  return (
    <section class="depth-page">
      <h2>Local connection catalog</h2>
      <For each={data()?.catalog}>
        {(c) => (
          <article class="setting-row">
            <span>
              <strong>{c.name}</strong>
              <small>{c.description}</small>
              <small>{c.state}</small>
            </span>
            <button
              disabled={c.state === 'unavailable'}
              onClick={() => {
                setKind(c.kind);
                setName(c.name);
              }}
            >
              Configure {c.name}
            </button>
          </article>
        )}
      </For>
      <form
        class="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const argv = parse(args());
          if (!argv) return;
          if (
            await act('connection.save', {
              name: name(),
              kind: kind(),
              endpoint: kind() === 'http' ? endpoint() : '',
              command: kind() === 'command' ? endpoint() : '',
              args: argv,
              credential: credential(),
              agentIds: [agent()],
            })
          ) {
            setCredential('');
            setName('');
            await refetch();
          }
        }}
      >
        <Field label="Connection name">
          <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
        </Field>
        <Field label="Connection kind">
          <select value={kind()} onChange={(e) => setKind(e.currentTarget.value)}>
            <option value="http">HTTP JSON endpoint</option>
            <option value="command">Trusted command</option>
          </select>
        </Field>
        <Field label="Connection endpoint or absolute executable">
          <input required value={endpoint()} onInput={(e) => setEndpoint(e.currentTarget.value)} />
        </Field>
        <Field label="Connection arguments JSON">
          <textarea value={args()} onInput={(e) => setArgs(e.currentTarget.value)} />
        </Field>
        <Field label="Connection credential">
          <input
            type="password"
            value={credential()}
            onInput={(e) => setCredential(e.currentTarget.value)}
          />
        </Field>
        <Field label="Connection agent grant">
          <select required value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">Choose agent</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <button>Save custom connection</button>
      </form>
      <Field label="Connection test input">
        <textarea value={input()} onInput={(e) => setInput(e.currentTarget.value)} />
      </Field>
      <For each={data()?.connections}>
        {(c) => (
          <article class="setting-row">
            <span>
              {c.name}
              <small>
                {c.enabled ? 'Connected configuration · not a connectivity guarantee' : 'Disabled'}{' '}
                · {c.hasCredential ? 'credential stored' : 'no credential'}
              </small>
            </span>
            <button
              disabled={!c.agentIds.length}
              onClick={async () => {
                const r = await act('connection.invoke', {
                  id: c.id,
                  agentId: c.agentIds[0],
                  input: input(),
                });
                if (r) {
                  setResult(r.text);
                  await refetch();
                }
              }}
            >
              Invoke {c.name}
            </button>
            <button
              onClick={async () => {
                await act('connection.save', { ...c, enabled: !c.enabled });
                await refetch();
              }}
            >
              {c.enabled ? 'Disable' : 'Enable'} connection {c.name}
            </button>
            <button
              onClick={async () => {
                await act('connection.delete', { id: c.id });
                await refetch();
              }}
            >
              Delete connection {c.name}
            </button>
          </article>
        )}
      </For>
      <pre class="mail-plain">{result()}</pre>
    </section>
  );
}
export function Terminal() {
  const [data, { refetch }] = createResource(() => command('terminal.status'));
  const [exe, setExe] = createSignal(''),
    [args, setArgs] = createSignal('[]');
  const timer = setInterval(() => {
    if (data()?.jobs.some((j: any) => j.status === 'running')) void refetch();
  }, 1000);
  onCleanup(() => clearInterval(timer));
  return (
    <section class="panel-scroll">
      <h2>Owner terminal</h2>
      <p>{data()?.notice}</p>
      <details>
        <summary>Terminal audit log</summary>
        <For each={data()?.audit}>
          {(e) => (
            <p>
              {e.action} · {e.target} · {new Date(e.at).toLocaleString()}
            </p>
          )}
        </For>
      </details>
      <p>
        {data()?.enabled
          ? 'Enabled · ' + data()?.mode
          : 'OFF by default. Host must set AGENTDESK_TERMINAL=1; safe mode always blocks execution.'}
      </p>
      <button onClick={() => void refetch()}>Refresh terminal status</button>
      <form
        class="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const argv = parse(args());
          if (argv && (await act('terminal.run', { command: exe(), args: argv }))) await refetch();
        }}
      >
        <Field label="Terminal executable">
          <input
            disabled={!data()?.enabled}
            required
            value={exe()}
            onInput={(e) => setExe(e.currentTarget.value)}
          />
        </Field>
        <Field label="Terminal arguments JSON">
          <textarea
            disabled={!data()?.enabled}
            value={args()}
            onInput={(e) => setArgs(e.currentTarget.value)}
          />
        </Field>
        <button disabled={!data()?.enabled}>Run terminal command</button>
      </form>
      <details>
        <summary>Host command allow-list</summary>
        <pre class="mail-plain">{JSON.stringify(data()?.allowlist || [], null, 2)}</pre>
      </details>
      <For each={data()?.jobs}>
        {(j) => (
          <article>
            <strong>
              {j.command} · {j.status}
            </strong>
            <button
              disabled={j.status !== 'running'}
              onClick={async () => {
                await act('terminal.kill', { id: j.id });
                await refetch();
              }}
            >
              Kill {j.id}
            </button>
            <pre class="mail-plain">{j.output}</pre>
          </article>
        )}
      </For>
    </section>
  );
}
export function UserControls(props: { section: 'shortcuts' | 'notifications' | 'tabs' }) {
  const [draft, setDraft] = createSignal<any>(JSON.parse(JSON.stringify(userPreferences() || {})));
  const save = async (value: any) => {
    const r = await act('user.preferences', { value });
    if (r) {
      setUserPreferences(r);
      setDraft(JSON.parse(JSON.stringify(r)));
      notify('Personal preferences saved');
    }
  };
  const [tabQuery, setTabQuery] = createSignal('');
  const [tabName, setTabName] = createSignal(''),
    [filter, setFilter] = createSignal('Unread');
  const [agent, setAgent] = createSignal(''),
    [channel, setChannel] = createSignal(''),
    [event, setEvent] = createSignal('complete'),
    [enabled, setEnabled] = createSignal(true);
  return (
    <section class="form-stack">
      <h2>
        {props.section === 'shortcuts'
          ? 'Personal keyboard shortcuts'
          : props.section === 'tabs'
            ? 'Saved sidebar tabs'
            : 'Notification rules'}
      </h2>
      <Show when={props.section === 'shortcuts'}>
        <p>
          Click a field and press a modifier/key combination. Conflicts and reserved browser/editor
          keys are refused. Applies in this open application, not other OS apps.
        </p>
        <For each={[...shortcutActions]}>
          {(action) => (
            <Field label={'Shortcut ' + action}>
              <input
                readonly
                value={draft().shortcuts?.[action] || defaultShortcuts[action]}
                onKeyDown={(e) => {
                  e.preventDefault();
                  const value = keyChord(e);
                  if (value)
                    setDraft({
                      ...draft(),
                      shortcuts: { ...defaultShortcuts, ...draft().shortcuts, [action]: value },
                    });
                }}
              />
            </Field>
          )}
        </For>
        <button onClick={() => void save({ shortcuts: draft().shortcuts || defaultShortcuts })}>
          Save shortcuts
        </button>
      </Show>
      <Show when={props.section === 'tabs'}>
        <Field label="Saved tab name">
          <input value={tabName()} onInput={(e) => setTabName(e.currentTarget.value)} />
        </Field>
        <Field label="Saved tab query">
          <input value={tabQuery()} onInput={(e) => setTabQuery(e.currentTarget.value)} />
        </Field>
        <Field label="Saved tab filter">
          <select value={filter()} onChange={(e) => setFilter(e.currentTarget.value)}>
            <For each={['All chats', 'Unread', 'Working', 'Hidden', 'Agents', 'Channels']}>
              {(f) => <option>{f}</option>}
            </For>
          </select>
        </Field>
        <button
          disabled={!tabName().trim()}
          onClick={() =>
            void save({
              tabs: [
                ...(draft().tabs || []),
                { name: tabName(), filter: filter(), query: tabQuery() },
              ],
            })
          }
        >
          Save sidebar tab
        </button>
        <For each={draft().tabs}>
          {(t, i) => (
            <div>
              {t.name} · {t.filter}
              <button
                onClick={() =>
                  void save({ tabs: draft().tabs.filter((_: any, n: number) => n !== i()) })
                }
              >
                Remove tab {t.name}
              </button>
            </div>
          )}
        </For>
      </Show>
      <Show when={props.section === 'notifications'}>
        <Field label="Quiet hours start (local hour)">
          <input
            type="number"
            min="0"
            max="23"
            value={draft().notifications?.quietStart ?? 22}
            onInput={(e) =>
              setDraft({
                ...draft(),
                notifications: { ...draft().notifications, quietStart: +e.currentTarget.value },
              })
            }
          />
        </Field>
        <Field label="Quiet hours end (local hour)">
          <input
            type="number"
            min="0"
            max="23"
            value={draft().notifications?.quietEnd ?? 7}
            onInput={(e) =>
              setDraft({
                ...draft(),
                notifications: { ...draft().notifications, quietEnd: +e.currentTarget.value },
              })
            }
          />
        </Field>
        <Field label="Notification agent">
          <select value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">All agents</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label="Notification channel">
          <select value={channel()} onChange={(e) => setChannel(e.currentTarget.value)}>
            <option value="">All conversations</option>
            <For each={snapshot()?.channels}>{(c) => <option value={c.id}>{c.name}</option>}</For>
          </select>
        </Field>
        <Field label="Notification event">
          <select value={event()} onChange={(e) => setEvent(e.currentTarget.value)}>
            <option value="complete">Complete</option>
            <option value="error">Error</option>
          </select>
        </Field>
        <label>
          <input
            type="checkbox"
            checked={enabled()}
            onChange={(e) => setEnabled(e.currentTarget.checked)}
          />
          Allow selected event
        </label>
        <button
          onClick={() =>
            setDraft({
              ...draft(),
              notifications: {
                ...draft().notifications,
                rules: [
                  ...(draft().notifications?.rules || []),
                  {
                    agentId: agent() || undefined,
                    channelId: channel() || undefined,
                    event: event(),
                    enabled: enabled(),
                  },
                ],
              },
            })
          }
        >
          Add notification rule
        </button>
        <For each={draft().notifications?.rules}>
          {(r, i) => (
            <p>
              {r.agentId || 'All agents'} · {r.channelId || 'All chats'} · {r.event} ·{' '}
              {r.enabled ? 'Allow' : 'Mute'}
              <button
                onClick={() =>
                  setDraft({
                    ...draft(),
                    notifications: {
                      ...draft().notifications,
                      rules: draft().notifications.rules.filter((_: any, n: number) => n !== i()),
                    },
                  })
                }
              >
                Remove notification rule {i() + 1}
              </button>
            </p>
          )}
        </For>
        <button
          onClick={() =>
            void save({
              notifications: {
                quietStart: 22,
                quietEnd: 7,
                ...draft().notifications,
                rules: draft().notifications?.rules || [],
              },
            })
          }
        >
          Save notification rules
        </button>
      </Show>
    </section>
  );
}
export function Sessions() {
  const [data, { refetch }] = createResource(() => authRequest('sessions'));
  return (
    <section>
      <h2>Your devices and sessions</h2>
      <button onClick={() => void refetch()}>Refresh sessions</button>
      <For each={data()?.sessions}>
        {(s) => (
          <article class="setting-row">
            <span>
              {s.device}
              <small>
                {s.current ? 'Current session' : 'Other session'} · expires{' '}
                {new Date(s.expiresAt).toLocaleString()}
              </small>
            </span>
            <button
              onClick={async () => {
                await authRequest('revoke-session', { id: s.id });
                if (s.current) location.reload();
                else await refetch();
              }}
            >
              Revoke session {s.current ? 'current' : s.id.slice(0, 8)}
            </button>
          </article>
        )}
      </For>
      <button
        onClick={async () => {
          await authRequest('logout-everywhere');
          setIdentity(null);
          location.reload();
        }}
      >
        Sign out everywhere
      </button>
    </section>
  );
}

export function BrowserProfiles(props: { agentId?: string }) {
  const [agent, setAgent] = createSignal(props.agentId || snapshot()?.agents[0]?.id || ''),
    [saved, setSaved] = createSignal(false);
  const run = async (action: string) => {
    const r = await act('browser.profile', { agentId: agent(), action });
    if (r) {
      setSaved(r.saved);
      notify(
        action === 'status'
          ? 'Browser profile status loaded'
          : 'Browser profile ' + action + ' complete',
      );
    }
  };
  return (
    <section class="form-stack">
      <h2>Encrypted browser profiles</h2>
      <p>
        Explicit snapshots of cookies and origin storage, encrypted on this host. No imported host
        browser profiles. Save only trusted session data; a saved profile is a credential.
      </p>
      <Field label="Browser profile agent">
        <select value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
          <option value="">Choose agent</option>
          <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
        </select>
      </Field>
      <p>{saved() ? 'Saved encrypted profile' : 'No profile loaded'}</p>
      <For each={['status', 'save', 'restore', 'delete']}>
        {(action) => (
          <button disabled={!agent()} onClick={() => void run(action)}>
            {action} browser profile
          </button>
        )}
      </For>
    </section>
  );
}
export function ClearHistory(props: { agentId: string }) {
  const [open, setOpen] = createSignal(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Delete history</button>
      <Show when={open()}>
        <Modal title="Tombstone agent history" onClose={() => setOpen(false)}>
          <p>
            This replaces messages in this agent's main chat and threads with deletion tombstones.
            Shared channel history is not cleared. Stop queued/running work first.
          </p>
          <button
            onClick={async () => {
              if (await act('agent.clearHistory', { id: props.agentId, confirm: true }))
                setOpen(false);
            }}
          >
            Confirm history tombstones
          </button>
        </Modal>
      </Show>
    </>
  );
}
export function DesktopControls() {
  const [enabled, setEnabled] = createSignal(false);
  const api = () => (window as any).agentdeskDesktop;
  createEffect(() => {
    if (api()) void api().autoStart().then(setEnabled);
  });
  return (
    <Show when={api()}>
      <section>
        <h3>Desktop shell</h3>
        <label>
          <input
            type="checkbox"
            checked={enabled()}
            onChange={async (e) => {
              try {
                setEnabled(await api().autoStart(e.currentTarget.checked));
              } catch {
                notify('System auto-start preference could not be changed');
              }
            }}
          />
          Open workspace at system login
        </label>
        <button onClick={() => void api().notify('AgentDesk', 'Native desktop notification test')}>
          Test native notification
        </button>
      </section>
    </Show>
  );
}
