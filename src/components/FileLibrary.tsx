import {
  createEffect,
  createSignal,
  createMemo,
  on,
  onCleanup,
  untrack,
  For,
  Show,
} from 'solid-js';
import { command, snapshot, identity } from '../api';
import { t as tr, language, formatDate } from '../i18n';
import { Field, Empty } from './UI';
import {
  visibleLibraryFiles,
  libraryRecentWindowMs,
  unfiledFolder,
  type LibraryFile as FileRecord,
} from '../../shared/library';

type Scope = { agentId: string; recent: boolean; folder: string };
export function FileLibrary(props: {
  agentId?: string;
  recent?: boolean;
  folder?: string;
  query?: string;
  onScopeChange?: (scope: Scope) => void;
}) {
  const [agent, setAgent] = createSignal(''),
    [folder, setFolder] = createSignal(''),
    [recent, setRecent] = createSignal(false);
  const [query, setQuery] = createSignal(''),
    [view, setView] = createSignal('list'),
    [sort, setSort] = createSignal<'name' | 'updated'>('updated');
  const [files, setFiles] = createSignal<FileRecord[]>([]),
    [loading, setLoading] = createSignal(false),
    [error, setError] = createSignal('');
  const key = () =>
    'agentdesk:library-view:' +
    (identity()?.id || 'anonymous') +
    ':' +
    (props.onScopeChange ? 'workspace' : props.agentId || 'all');
  createEffect(
    on(key, (key) => {
      let saved: Record<string, unknown> = {};
      try {
        saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
      } catch {
        /* retain defaults */
      }
      setView(saved.view === 'grid' ? 'grid' : 'list');
      setSort(saved.sort === 'name' ? 'name' : 'updated');
      setQuery(typeof saved.query === 'string' ? saved.query : '');
    }),
  );
  createEffect(() => {
    const saved = { view: view(), sort: sort(), query: query() };
    try {
      localStorage.setItem(key(), JSON.stringify(saved));
    } catch {
      /* local preference persistence is optional */
    }
  });
  createEffect(() => {
    setAgent(props.agentId || '');
    setFolder(props.folder || '');
    setRecent(!!props.recent);
  });
  const scope = (): Scope => ({ agentId: agent(), folder: folder(), recent: recent() });
  const changeScope = (values: Partial<Scope>) => {
    const next = { ...scope(), ...values };
    setAgent(next.agentId);
    setFolder(next.folder);
    setRecent(next.recent);
    props.onScopeChange?.(next);
  };
  let request = 0,
    alive = true;
  onCleanup(() => {
    alive = false;
    request++;
  });
  async function load(inputAgent = agent()) {
    const current = ++request;
    setLoading(true);
    setError('');
    try {
      const rows = await command<FileRecord[]>('library.list', {
        agentId: inputAgent || undefined,
      });
      if (alive && current === request) setFiles(rows);
    } catch (reason) {
      if (alive && current === request)
        setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (alive && current === request) setLoading(false);
    }
  }
  const attachmentRevision = createMemo(() =>
    JSON.stringify(
      snapshot()
        ?.messages.filter(
          (message) => message.attachments?.length && (!agent() || message.agentId === agent()),
        )
        .map((message) => [
          message.id,
          message.deletedAt,
          message.attachments?.map((file) => [file.name, file.size]),
        ]) || [],
    ),
  );
  let activeAgent: string | undefined;
  createEffect(() => {
    const inputAgent = agent();
    attachmentRevision();
    const retained = untrack(
      () =>
        new Set(
          snapshot()
            ?.messages.filter(
              (message) => !message.deletedAt && (!inputAgent || message.agentId === inputAgent),
            )
            .flatMap((message) =>
              (message.attachments || []).map((_, index) => message.id + '-' + index),
            ) || [],
        ),
    );
    if (activeAgent !== inputAgent) setFiles([]);
    else setFiles((rows) => rows.filter((row) => retained.has(row.messageId + '-' + row.index)));
    activeAgent = inputAgent;
    void load(inputAgent);
  });
  const visible = () =>
    visibleLibraryFiles(
      files().filter(
        (file) =>
          (!recent() || Date.now() - file.createdAt < libraryRecentWindowMs) &&
          (!folder() || (folder() === unfiledFolder ? !file.folder : file.folder === folder())),
      ),
      props.query ?? query(),
      sort(),
      language(),
    );
  const fileKey = (file: FileRecord) => file.messageId + '-' + file.index;
  const byKey = createMemo(() => new Map(files().map((file) => [fileKey(file), file])));
  return (
    <section class="depth-page file-library" aria-busy={loading()}>
      <h2>{tr('mbb2e2d0fd34f')}</h2>
      <div class="file-library-filters">
        <Field label={tr('m74fdefe3605f')}>
          <select
            value={agent()}
            disabled={!!props.agentId && !props.onScopeChange}
            onChange={(event) => changeScope({ agentId: event.currentTarget.value })}
          >
            <option value="" selected={!agent()}>
              {tr('m54c32d3e2cfa')}
            </option>
            <For each={snapshot()?.agents}>
              {(agentRow) => (
                <option value={agentRow.id} selected={agentRow.id === agent()}>
                  {agentRow.name}
                </option>
              )}
            </For>
          </select>
        </Field>
        <Field label={tr('mb3da4370a0d9')}>
          <input
            value={folder() === unfiledFolder ? '' : folder()}
            placeholder={folder() === unfiledFolder ? tr('m4c7c48eae8fc') : undefined}
            maxLength={120}
            onInput={(event) => changeScope({ folder: event.currentTarget.value })}
          />
        </Field>
        <button aria-pressed={recent()} onClick={() => changeScope({ recent: !recent() })}>
          {tr('mb3171d164f7b')}
        </button>
        <Show when={props.query === undefined}>
          <Field label={tr('r16LibrarySearch')}>
            <input value={query()} onInput={(event) => setQuery(event.currentTarget.value)} />
          </Field>
        </Show>
      </div>
      <div class="file-library-toolbar">
        <div class="segment">
          <button aria-pressed={view() === 'list'} onClick={() => setView('list')}>
            {tr('r16LibraryList')}
          </button>
          <button aria-pressed={view() === 'grid'} onClick={() => setView('grid')}>
            {tr('r16LibraryGrid')}
          </button>
        </div>
        <Field label={tr('r16LibrarySort')}>
          <select
            value={sort()}
            onChange={(event) => setSort(event.currentTarget.value as 'name' | 'updated')}
          >
            <option value="updated" selected={sort() === 'updated'}>
              {tr('r16LibraryByUpdated')}
            </option>
            <option value="name" selected={sort() === 'name'}>
              {tr('r16LibraryByName')}
            </option>
          </select>
        </Field>
        <button disabled={loading()} onClick={() => void load()}>
          {tr('r16LibraryRefresh')}
        </button>
      </div>
      <Show when={loading()}>
        <p role="status">{tr('r16LibraryLoading')}</p>
      </Show>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
      <p>
        {visible().length}
        {tr('mb7a283ad3fd6')}
      </p>
      <Show when={!loading() && !error() && !visible().length}>
        <Empty
          icon="folder"
          title={tr(files().length ? 'r16LibraryNoMatches' : 'r16LibraryEmpty')}
          description={tr('r16LibraryEmptyBody')}
        />
      </Show>
      <div class="library-file-results" classList={{ 'library-file-grid': view() === 'grid' }}>
        <For each={visible().map(fileKey)}>
          {(key) => {
            const initial = byKey().get(key)!;
            return <LibraryFileRow file={byKey().get(key) || initial} onMoved={() => load()} />;
          }}
        </For>
      </div>
    </section>
  );
}
function LibraryFileRow(props: { file: FileRecord; onMoved: () => Promise<void> }) {
  const [draft, setDraft] = createSignal(props.file.folder),
    [saving, setSaving] = createSignal(false),
    [error, setError] = createSignal('');
  createEffect(
    on(
      () => props.file.folder,
      (folder, previous) => {
        if (previous === undefined || draft().trim() === previous) setDraft(folder);
      },
    ),
  );
  const dirty = () => draft().trim() !== props.file.folder;
  const source = () => {
    if (props.file.source === 'user') return tr('r16LibraryUploaded');
    const name = snapshot()?.agents.find((agent) => agent.id === props.file.agentId)?.name;
    return props.file.source === 'assistant' && name
      ? tr('r16LibraryGenerated', { name })
      : tr('r16LibraryOtherSource');
  };
  let alive = true;
  onCleanup(() => {
    alive = false;
  });
  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (saving() || !dirty()) return;
    setSaving(true);
    setError('');
    try {
      await command('library.folder', {
        messageId: props.file.messageId,
        index: props.file.index,
        folder: draft().trim(),
      });
      if (alive) await props.onMoved();
    } catch (reason) {
      if (alive) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (alive) setSaving(false);
    }
  }
  return (
    <article class="setting-row library-file">
      <div class="library-file-description">
        <a href={props.file.url} download={props.file.name}>
          {props.file.name}
        </a>
        <small>
          {new Intl.NumberFormat(language(), {
            style: 'unit',
            unit: 'byte',
            unitDisplay: 'short',
          }).format(props.file.size)}{' '}
          · {props.file.kind}
        </small>
        <small>
          {source()} · {props.file.folder || tr('mca98f4c7bf9d')}
        </small>
        <small>{tr('r16LibraryUpdated', { time: formatDate(props.file.updatedAt) })}</small>
      </div>
      <form class="library-file-move" onSubmit={(event) => void save(event)}>
        <Field label={tr('m826297b62bff') + props.file.name}>
          <input
            maxLength={120}
            value={draft()}
            disabled={saving() || identity()?.role === 'read-only'}
            onInput={(event) => setDraft(event.currentTarget.value)}
          />
        </Field>
        <div>
          <button
            type="submit"
            aria-label={tr('r16LibraryMove', { name: props.file.name })}
            disabled={!dirty() || saving() || identity()?.role === 'read-only'}
          >
            {tr('m1509f561f241')}
          </button>
          <button
            type="button"
            aria-label={tr('r16LibraryCancelMove', { name: props.file.name })}
            disabled={!dirty() || saving()}
            onClick={() => {
              setDraft(props.file.folder);
              setError('');
            }}
          >
            {tr('m19766ed6ccb2')}
          </button>
        </div>
        <Show when={error()}>
          <p role="alert">{error()}</p>
        </Show>
      </form>
    </article>
  );
}
