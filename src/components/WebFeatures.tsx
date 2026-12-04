import { t as tr } from '../i18n';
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
      <h2>{tr('mbb2e2d0fd34f')}</h2>
      <div class="form-stack">
        <Field label={tr('m74fdefe3605f')}>
          <select value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">{tr('m54c32d3e2cfa')}</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label={tr('mb3da4370a0d9')}>
          <input value={folder()} onInput={(e) => setFolder(e.currentTarget.value)} />
        </Field>
        <button aria-pressed={recent()} onClick={() => setRecent(!recent())}>
          {tr('mb3171d164f7b')}
        </button>
      </div>
      <p>
        {files()?.length || 0}
        {tr('m3d7db37d08f9')}
      </p>
      <For each={files()}>
        {(f) => (
          <article class="setting-row">
            <span>
              <a href={f.url} download={f.name}>
                {f.name}
              </a>
              <small>
                {f.size}
                {tr('m9ec239356ce9')}
                {f.folder || 'No folder'}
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
      <h2>{tr('ma91750f1b5ee')}</h2>
      <p>
        {data()?.bytes || 0}
        {tr('mdc5cad1988e2')}
        {data()?.files || 0}
        {tr('me7dcf6aaec29')}
      </p>
      <button onClick={() => void refetch()}>{tr('md5a01cb20faf')}</button>
      <For each={data()?.candidates}>
        {(f) => (
          <p>
            {f.path} · {f.bytes}
            {tr('m277089d91c0b')}
          </p>
        )}
      </For>
      <button disabled={!data()?.candidates.length} onClick={() => setConfirm(true)}>
        {tr('m76d18127c343')}
      </button>
      <Show when={confirm()}>
        <Modal title={tr('m94e13c62f2ca')} onClose={() => setConfirm(false)}>
          <p>
            {tr('m94a34027903b')}
            {data()?.candidates.length}
            {tr('ma4d53ce74a9e')}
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
            {tr('m190494bc03c5')}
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
      <h2>{tr('m0cdd55b4a419')}</h2>
      <p>{tr('ma3aab1979fe2')}</p>
      <button onClick={() => edit()}>{tr('m55159b3215f0')}</button>
      <For each={data()}>
        {(t) => (
          <article class="setting-row">
            <span>
              <strong>{t.name}</strong>
              <small>
                {t.rows.length}
                {tr('m8324d25b11a0')}
                {t.columns.join(', ')}
              </small>
            </span>
            <button onClick={() => edit(t)}>
              {tr('md0766b793de4')}
              {t.name}
            </button>
            <button
              onClick={async () => {
                const r = await act('table.csv', { id: t.id, agentId: props.agentId });
                if (r) downloadText(t.name + '.csv', r.csv, 'text/csv');
              }}
            >
              {tr('me6249e8219c3')}
              {t.name}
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
              {tr('mc34051351939')}
              {t.name}
            </button>
          </article>
        )}
      </For>
      <Show when={editing()}>
        <Modal title={tr('me8106f9aa33a')} onClose={() => setEditing(undefined)}>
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
            <Field label={tr('m529667eb9a21')}>
              <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
            </Field>
            <Field label={tr('mc2c6d808075a')}>
              <input required value={cols()} onInput={(e) => setCols(e.currentTarget.value)} />
            </Field>
            <Field label={tr('ma7ec9e033eef')}>
              <textarea value={rows()} onInput={(e) => setRows(e.currentTarget.value)} />
            </Field>
            <Field label={tr('mb6d042911ea3')}>
              <textarea value={grants()} onInput={(e) => setGrants(e.currentTarget.value)} />
            </Field>
            <small>
              {tr('m050168035cf8')}{' '}
              {snapshot()
                ?.agents.map((a) => a.name + ': ' + a.id)
                .join('; ')}
            </small>
            <button>{tr('m4c1d72d2971a')}</button>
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
      <h2>{tr('m4cacb15e9b27')}</h2>
      <p>{tr('m615d127973cf')}</p>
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
        <Field label={tr('me98af105bc0e')}>
          <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
        </Field>
        <Field label={tr('m28fe8e17cd1e')}>
          <select required value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">{tr('mf7c0bf69c3cf')}</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label={tr('mc592a7449348')}>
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
        <p>
          {files().length}
          {tr('m8485d3858fab')}
        </p>
        <button disabled={!files().length}>{tr('m5e2edc8c9314')}</button>
      </form>
      <For each={data()?.sites}>
        {(site) => (
          <article class="setting-row">
            <span>
              <strong>{site.name}</strong>
              <a href={'/published/' + site.token + '/index.html'} target="_blank" rel="noreferrer">
                {tr('med077f3d8125')}
                {site.name}
              </a>
              <small>{site.enabled ? 'Enabled' : 'Disabled'}</small>
            </span>
            <button
              onClick={async () => {
                await act('site.toggle', { id: site.id, enabled: !site.enabled });
                await refetch();
              }}
            >
              {site.enabled ? 'Disable' : 'Enable'}
              {tr('mfbae041b02c4')}
              {site.name}
            </button>
            <button
              onClick={async () => {
                await act('site.delete', { id: site.id });
                await refetch();
              }}
            >
              {tr('me6b0273b8609')}
              {site.name}
            </button>
          </article>
        )}
      </For>
      <details>
        <summary>{tr('mf913aae7461e')}</summary>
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
      <h2>{tr('m59de68ea4fcd')}</h2>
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
              {tr('m6defafa2caa6')}
              {c.name}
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
        <Field label={tr('m686d4d5d8ecd')}>
          <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
        </Field>
        <Field label={tr('m678c1ee00b0a')}>
          <select value={kind()} onChange={(e) => setKind(e.currentTarget.value)}>
            <option value="http">{tr('mfbce99acc7b1')}</option>
            <option value="command">{tr('m7a569ff1cf95')}</option>
          </select>
        </Field>
        <Field label={tr('m44f9434381cd')}>
          <input required value={endpoint()} onInput={(e) => setEndpoint(e.currentTarget.value)} />
        </Field>
        <Field label={tr('m9dd7c262b15e')}>
          <textarea value={args()} onInput={(e) => setArgs(e.currentTarget.value)} />
        </Field>
        <Field label={tr('m0b241fd0aada')}>
          <input
            type="password"
            value={credential()}
            onInput={(e) => setCredential(e.currentTarget.value)}
          />
        </Field>
        <Field label={tr('m32ffaff5930e')}>
          <select required value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">{tr('mf7c0bf69c3cf')}</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <button>{tr('mb03728551949')}</button>
      </form>
      <Field label={tr('mf44e72899927')}>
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
              {tr('m90092e5fb861')}
              {c.name}
            </button>
            <button
              onClick={async () => {
                await act('connection.save', { ...c, enabled: !c.enabled });
                await refetch();
              }}
            >
              {c.enabled ? 'Disable' : 'Enable'}
              {tr('mb38d9d168c3a')}
              {c.name}
            </button>
            <button
              onClick={async () => {
                await act('connection.delete', { id: c.id });
                await refetch();
              }}
            >
              {tr('me960651babb1')}
              {c.name}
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
      <h2>{tr('m2f30ea7e95b7')}</h2>
      <p>{data()?.notice}</p>
      <details>
        <summary>{tr('me62db693833b')}</summary>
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
      <button onClick={() => void refetch()}>{tr('me42a7c3277e0')}</button>
      <form
        class="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const argv = parse(args());
          if (argv && (await act('terminal.run', { command: exe(), args: argv }))) await refetch();
        }}
      >
        <Field label={tr('m185eccded2df')}>
          <input
            disabled={!data()?.enabled}
            required
            value={exe()}
            onInput={(e) => setExe(e.currentTarget.value)}
          />
        </Field>
        <Field label={tr('m8792a9c2595a')}>
          <textarea
            disabled={!data()?.enabled}
            value={args()}
            onInput={(e) => setArgs(e.currentTarget.value)}
          />
        </Field>
        <button disabled={!data()?.enabled}>{tr('mdd6f794e02b0')}</button>
      </form>
      <details>
        <summary>{tr('ma54fb87df6ca')}</summary>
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
              {tr('mee72959b9b18')}
              {j.id}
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
        <p>{tr('md88963bed605')}</p>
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
          {tr('m7b2f1c8551ae')}
        </button>
      </Show>
      <Show when={props.section === 'tabs'}>
        <Field label={tr('m48efbb01dda5')}>
          <input value={tabName()} onInput={(e) => setTabName(e.currentTarget.value)} />
        </Field>
        <Field label={tr('mec14e1c7c606')}>
          <input value={tabQuery()} onInput={(e) => setTabQuery(e.currentTarget.value)} />
        </Field>
        <Field label={tr('md90479f4942e')}>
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
          {tr('m9d0e8a0fe33d')}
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
                {tr('ma279883b8071')}
                {t.name}
              </button>
            </div>
          )}
        </For>
      </Show>
      <Show when={props.section === 'notifications'}>
        <Field label={tr('m44469d896e05')}>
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
        <Field label={tr('m437f79cdc653')}>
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
        <Field label={tr('m9990471562b7')}>
          <select value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">{tr('m54c32d3e2cfa')}</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label={tr('mddc6ce29f43f')}>
          <select value={channel()} onChange={(e) => setChannel(e.currentTarget.value)}>
            <option value="">{tr('mecf200f4c2e5')}</option>
            <For each={snapshot()?.channels}>{(c) => <option value={c.id}>{c.name}</option>}</For>
          </select>
        </Field>
        <Field label={tr('m2cc06f80f5ee')}>
          <select value={event()} onChange={(e) => setEvent(e.currentTarget.value)}>
            <option value="complete">{tr('m143b270a3260')}</option>
            <option value="error">{tr('m54a0e8c17ebb')}</option>
          </select>
        </Field>
        <label>
          <input
            type="checkbox"
            checked={enabled()}
            onChange={(e) => setEnabled(e.currentTarget.checked)}
          />
          {tr('m7a03f3f66458')}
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
          {tr('md011b2410f39')}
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
                {tr('m789015c2d8ce')}
                {i() + 1}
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
          {tr('m7d426c952309')}
        </button>
      </Show>
    </section>
  );
}
export function Sessions() {
  const [data, { refetch }] = createResource(() => authRequest('sessions'));
  return (
    <section>
      <h2>{tr('m4a33a1792d82')}</h2>
      <button onClick={() => void refetch()}>{tr('m8bbcdf8b054d')}</button>
      <For each={data()?.sessions}>
        {(s) => (
          <article class="setting-row">
            <span>
              {s.device}
              <small>
                {s.current ? 'Current session' : 'Other session'}
                {tr('m1de5fe01e955')} {new Date(s.expiresAt).toLocaleString()}
              </small>
            </span>
            <button
              onClick={async () => {
                await authRequest('revoke-session', { id: s.id });
                if (s.current) location.reload();
                else await refetch();
              }}
            >
              {tr('m8130308bb5fd')}
              {s.current ? 'current' : s.id.slice(0, 8)}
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
        {tr('maf180fca9025')}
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
      <h2>{tr('m445afa31bffb')}</h2>
      <p>{tr('m096fb412ccae')}</p>
      <Field label={tr('m62319ddc566f')}>
        <select value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
          <option value="">{tr('mf7c0bf69c3cf')}</option>
          <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
        </select>
      </Field>
      <p>{saved() ? 'Saved encrypted profile' : 'No profile loaded'}</p>
      <For each={['status', 'save', 'restore', 'delete']}>
        {(action) => (
          <button disabled={!agent()} onClick={() => void run(action)}>
            {action}
            {tr('m346ff7f08aca')}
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
      <button onClick={() => setOpen(true)}>{tr('m576ab1b2e621')}</button>
      <Show when={open()}>
        <Modal title={tr('mb379c290fa54')} onClose={() => setOpen(false)}>
          <p>{tr('m81db0e92ce5c')}</p>
          <button
            onClick={async () => {
              if (await act('agent.clearHistory', { id: props.agentId, confirm: true }))
                setOpen(false);
            }}
          >
            {tr('mb4a865bb21b4')}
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
        <h3>{tr('m5bdac861e3b3')}</h3>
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
          {tr('ma9ed2695f9a2')}
        </label>
        <button onClick={() => void api().notify('AgentDesk', 'Native desktop notification test')}>
          {tr('mbc01a795c31b')}
        </button>
      </section>
    </Show>
  );
}
