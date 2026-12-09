import { unfiledFolder } from '../../shared/library';
import { label as displayLabel } from '../i18n';
import { t as tr } from '../i18n';
import { FileLibrary } from './WebFeatures';
import { McpSettings } from './Integrations';
import { createSignal, createMemo, createEffect, on, For, Show } from 'solid-js';
import type { Memory, Skill, VaultItem, Snapshot } from '../../shared/types';
import { snapshot, setSnapshot, act, notify, command, identity } from '../api';
import Icon from './Icon';
import Avatar from './Avatar';
import { Badge, Empty, Field, Modal, IconButton, Toggle } from './UI';
export function Memories(props: { agentId?: string } = {}) {
  const [editor, setEditor] = createSignal<Memory | null | undefined>();
  const [query, setQuery] = createSignal('');
  const [agent, setAgent] = createSignal(props.agentId || '');
  const [deleted, setDeleted] = createSignal<Memory>();
  const [clear, setClear] = createSignal(false);
  const memories = () =>
    snapshot()?.memories.filter(
      (m) =>
        (!agent() || m.agentId === agent()) && m.text.toLowerCase().includes(query().toLowerCase()),
    ) || [];
  return (
    <div class="page-content">
      <div class="page-heading">
        <div>
          <div class="eyebrow">{tr('m190488832ddb')}</div>
          <h1>{tr('m12c1b7ec800f')}</h1>
          <p>{tr('mfcd47b18b7a3')}</p>
        </div>
        <button
          class="primary"
          onClick={() =>
            snapshot()?.agents.length ? setEditor(null) : notify(tr('mbcdc1892bdd9'))
          }
        >
          <Icon name="plus" size="var(--size-14px)" />
          {tr('ma1d1a4171a64')}
        </button>
      </div>
      <div class="knowledge-banner">
        <div class="knowledge-art">
          ✧<span>✦</span>
        </div>
        <div>
          <h3>{tr('m8dab009957a0')}</h3>
          <p>{tr('m17ef20aaea6d')}</p>
        </div>
        <Badge>{tr('mcdef35b51f24')}</Badge>
      </div>
      <div class="list-toolbar">
        <label class="page-search">
          <Icon name="search" size="var(--size-15px)" />
          <input
            placeholder={tr('m65b0f802f7f4')}
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <select
          class="filter-select"
          disabled={!!props.agentId}
          aria-label={tr('m577da8c2f1d1')}
          value={agent()}
          onChange={(e) => setAgent(e.currentTarget.value)}
        >
          <option value="">{tr('m54c32d3e2cfa')}</option>
          <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
        </select>
      </div>
      <Show
        when={memories().length}
        fallback={
          <Empty icon="sparkles" title={tr('ma03af5c5b5f8')} description={tr('m30417be10d2f')} />
        }
      >
        <For each={[true, false]}>
          {(always) => (
            <Show when={memories().some((m) => m.always === always)}>
              <div class="section-heading space">
                <h2>{always ? tr('mbf0744ccb993') : tr('m1eb3d561940b')}</h2>
                <Badge>
                  {memories().filter((m) => m.always === always).length}
                  {tr('m89ad77ff4eb4')}
                </Badge>
              </div>
              <div class="memory-grid">
                <For each={memories().filter((m) => m.always === always)}>
                  {(m) => {
                    const a = () => snapshot()?.agents.find((a) => a.id === m.agentId);
                    return (
                      <article class="memory-card">
                        <div>
                          <Badge>{always ? tr('mf859f557a232') : tr('m4ac806f7433d')}</Badge>
                          <div>
                            <IconButton
                              icon="edit"
                              label={tr('mb38b78726a70')}
                              onClick={() => setEditor(m)}
                            />
                            <IconButton
                              icon="trash"
                              label={tr('m3aba54142158')}
                              onClick={async () => {
                                if (await act('memory.delete', { id: m.id })) setDeleted(m);
                              }}
                            />
                          </div>
                        </div>
                        <p>{m.text}</p>
                        <footer>
                          <Avatar
                            finish={a()?.avatarStyle}
                            eyes={a()?.avatarEyes}
                            id={a()?.id}
                            hue={a()?.hue}
                            shape={a()?.shape}
                            size="var(--size-21px)"
                          />
                          <span>{a()?.name}</span>
                          <small>{tr('m9933eac95a40')}</small>
                        </footer>
                      </article>
                    );
                  }}
                </For>
              </div>
            </Show>
          )}
        </For>
        <Show when={agent()}>
          <button
            class="danger text-button"
            style={{ 'margin-top': 'var(--size-25px)' }}
            onClick={() => setClear(true)}
          >
            {tr('m7a337c336743')}
          </button>
        </Show>
      </Show>
      <Show when={deleted()}>
        <div class="inline-undo">
          <span>{tr('mf31dc0172d69')}</span>
          <button
            onClick={async () => {
              const m = deleted()!;
              await act('memory.restore', { id: m.id });
              setDeleted(undefined);
            }}
          >
            {tr('ma8283ade3185')}
          </button>
          <IconButton
            icon="close"
            label={tr('ma1ca2ee4cc57')}
            onClick={() => setDeleted(undefined)}
          />
        </div>
      </Show>
      <Show when={editor() !== undefined}>
        <MemoryForm
          agentId={props.agentId}
          memory={editor() || undefined}
          onClose={() => setEditor(undefined)}
        />
      </Show>
      <Show when={clear()}>
        <Modal
          title={tr('m5bc9a1c73afc')}
          description={tr('m5fe0ecd55f15')}
          onClose={() => setClear(false)}
        >
          <footer class="modal-footer">
            <button class="subtle" onClick={() => setClear(false)}>
              {tr('ma5f8f68b3a52')}
            </button>
            <button
              class="danger-button"
              onClick={async () => {
                await act('memory.clear', { agentId: agent() });
                setClear(false);
              }}
            >
              {tr('m1d10687d75cb')}
            </button>
          </footer>
        </Modal>
      </Show>
    </div>
  );
}
function MemoryForm(props: { agentId?: string; memory?: Memory; onClose: () => void }) {
  const m = props.memory;
  const [text, setText] = createSignal(m?.text || '');
  const [agent, setAgent] = createSignal(
    m?.agentId || props.agentId || snapshot()?.agents[0]?.id || '',
  );
  const [always, setAlways] = createSignal(m?.always ?? true);
  const [relevant, setRelevant] = createSignal(m?.relevant !== false);
  return (
    <Modal
      title={m ? tr('mb38b78726a70') : tr('ma56cd69e26f4')}
      description={tr('mb6f161375ad0')}
      onClose={props.onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await act('memory.save', {
              id: m?.id,
              agentId: agent(),
              text: text(),
              always: always(),
              relevant: relevant(),
            })
          )
            props.onClose();
        }}
      >
        <Field label={tr('m11cbee289fca')}>
          <textarea
            required
            maxlength={4000}
            rows={4}
            placeholder={tr('m6dacc837ea2a')}
            value={text()}
            onInput={(e) => setText(e.currentTarget.value)}
          />
        </Field>
        <label>
          <input
            type="checkbox"
            checked={relevant()}
            onChange={(e) => setRelevant(e.currentTarget.checked)}
          />
          {tr('m4a48b075595c')}
        </label>
        <Field label={tr('mc3a2b3815b3b')}>
          <select
            disabled={!!m || !!props.agentId}
            value={agent()}
            onChange={(e) => setAgent(e.currentTarget.value)}
          >
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <div class="setting-row">
          <span>
            <strong>{tr('m8109316d38eb')}</strong>
            <small>{tr('m6b41f41ce2b7')}</small>
          </span>
          <Toggle label={tr('m8109316d38eb')} value={always()} onChange={setAlways} />
        </div>
        <Show when={!always()}>
          <div class="notice">{tr('mb8ceb9bdef3d')}</div>
        </Show>
        <footer class="modal-footer">
          <button class="subtle" type="button" onClick={props.onClose}>
            {tr('m19766ed6ccb2')}
          </button>
          <button class="primary">{tr('m26ddf55db784')}</button>
        </footer>
      </form>
    </Modal>
  );
}
export function Library() {
  const [editor, setEditor] = createSignal<Skill | null | undefined>();
  const [tab, setTab] = createSignal('Files');
  const [query, setQuery] = createSignal('');
  const [libraryAgent, setLibraryAgent] = createSignal('');
  const [recent, setRecent] = createSignal(false);
  const [folderFilter, setFolderFilter] = createSignal('');
  const preferenceKey = () => 'agentdesk:library:' + (identity()?.id || 'anonymous');
  const clearScope = () => {
    setLibraryAgent('');
    setRecent(false);
    setFolderFilter('');
  };
  createEffect(
    on(preferenceKey, (key) => {
      let saved: Record<string, unknown> = {};
      try {
        saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
      } catch {
        /* safe defaults */
      }
      setTab(
        ['Files', 'Skills', 'MCP servers'].includes(String(saved.tab))
          ? String(saved.tab)
          : 'Files',
      );
      setQuery(typeof saved.query === 'string' ? saved.query : '');
      setLibraryAgent(typeof saved.agent === 'string' ? saved.agent : '');
      setRecent(saved.recent === true);
      setFolderFilter(typeof saved.folder === 'string' ? saved.folder : '');
    }),
  );
  createEffect(() => {
    const saved = {
      tab: tab(),
      query: query(),
      agent: libraryAgent(),
      recent: recent(),
      folder: folderFilter(),
    };
    try {
      localStorage.setItem(preferenceKey(), JSON.stringify(saved));
    } catch {
      /* local preferences may be unavailable */
    }
  });
  const skills = () =>
    snapshot()?.skills.filter((s) =>
      `${s.name} ${s.description}`.toLowerCase().includes(query().toLowerCase()),
    ) || [];
  return (
    <div class="library-workspace">
      <nav class="library-nav" aria-label={tr('m47f7820e385a')}>
        <label class="page-search">
          <Icon name="search" size="var(--size-14px)" />
          <input
            aria-label={tr('m21a933ab0f78')}
            placeholder={tr('m21a933ab0f78')}
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <button
          aria-pressed={tab() === 'Files' && !libraryAgent() && !recent() && !folderFilter()}
          classList={{
            active: tab() === 'Files' && !libraryAgent() && !recent() && !folderFilter(),
          }}
          onClick={() => {
            setTab('Files');
            clearScope();
          }}
        >
          <Icon name="folder" size="var(--size-14px)" />
          {tr('m866956901fd1')}
        </button>
        <button
          aria-pressed={recent()}
          onClick={() => {
            setTab('Files');
            const next = !recent();
            clearScope();
            setRecent(next);
          }}
        >
          <Icon name="clock" size="var(--size-14px)" />
          {tr('m690dbe9dc099')}
        </button>
        <button
          aria-pressed={!!folderFilter()}
          onClick={() => {
            setTab('Files');
            const next = folderFilter() === unfiledFolder ? '' : unfiledFolder;
            clearScope();
            setFolderFilter(next);
          }}
        >
          <Icon name="folder" size="var(--size-14px)" />
          {tr('m4c7c48eae8fc')}
        </button>
        <h3>{tr('m62ef6fd92ee1')}</h3>
        <button aria-pressed={tab() === 'Skills'} onClick={() => setTab('Skills')}>
          <Icon name="sparkles" size="var(--size-14px)" />
          {tr('m66d0f523a379')}
        </button>
        <button aria-pressed={tab() === 'MCP servers'} onClick={() => setTab('MCP servers')}>
          <Icon name="link" size="var(--size-14px)" />
          {tr('m22a7559f09bf')}
        </button>
        <h3>{tr('m279b44d2ab4b')}</h3>
        <For each={snapshot()?.agents}>
          {(a) => (
            <button
              title={a.name}
              aria-pressed={libraryAgent() === a.id}
              onClick={() => {
                setTab('Files');
                clearScope();
                setLibraryAgent(a.id);
              }}
            >
              <Avatar
                id={a.id}
                eyes={a.avatarEyes}
                finish={a.avatarStyle}
                hue={a.hue}
                shape={a.shape}
                size="var(--size-18px)"
              />
              {a.name}
            </button>
          )}
        </For>
      </nav>
      <div class="page-content library-content" data-tab={tab()}>
        <div class="page-heading">
          <div>
            <div class="eyebrow">{tr('m98d5ae5f8276')}</div>
            <h1>{tab() === 'Files' ? tr('m866956901fd1') : displayLabel(tab())}</h1>
          </div>
          <Show when={tab() === 'Skills'}>
            <div>
              <label class="subtle">
                {tr('mb17ae6dd4624')}
                <input
                  type="file"
                  accept=".zip"
                  aria-label={tr('mb17ae6dd4624')}
                  onChange={async (e) => {
                    const field = e.currentTarget;
                    const file = field.files?.[0];
                    if (!file) return;
                    try {
                      if (file.size > 130000) throw new Error('ZIP exceeds 130 KB limit');
                      const bytes = new Uint8Array(await file.arrayBuffer());
                      let text = '';
                      for (const byte of bytes) text += String.fromCharCode(byte);
                      await command('skill.import', {
                        bundle: btoa(text),
                        agentIds: [],
                        enabled: true,
                      });
                      await act('workspace.snapshot');
                      notify(tr('m4a2a02e0bad8'));
                    } catch (e: any) {
                      notify(e.message);
                    } finally {
                      field.value = '';
                    }
                  }}
                />
              </label>
              <button class="primary" onClick={() => setEditor(null)}>
                <Icon name="plus" size="var(--size-14px)" />
                {tr('m1a9030082a20')}
              </button>
            </div>
          </Show>
        </div>
        <div class="list-toolbar library-toolbar">
          <div class="segment">
            <For each={['Skills', 'Files', 'MCP servers']}>
              {(v) => (
                <button classList={{ active: tab() === v }} onClick={() => setTab(v)}>
                  {displayLabel(v)}
                </button>
              )}
            </For>
          </div>
          <label class="page-search">
            <Icon name="search" size="var(--size-14px)" />
            <input
              aria-label={tr('r16LibrarySearch')}
              placeholder={tr('m9d62624ed457')}
              value={query()}
              onInput={(e) => setQuery(e.currentTarget.value)}
            />
          </label>
        </div>
        <Show when={tab() === 'Skills'}>
          <Show
            when={skills().length}
            fallback={
              <Empty icon="library" title={tr('mac13057f59bc')} description={tr('ma52816927d40')}>
                <button class="subtle" onClick={() => setEditor(null)}>
                  {tr('mf2afd82beefb')}
                  <Icon name="plus" size="var(--size-14px)" />
                </button>
              </Empty>
            }
          >
            <div class="skill-grid">
              <For each={skills()}>
                {(s) => (
                  <div class="skill-card">
                    <header>
                      <span class="list-icon">
                        <Icon name="file" size="var(--size-19px)" />
                      </span>
                      <Badge>
                        {tr('m667e648345e3')}
                        {s.revision}
                      </Badge>
                      <Toggle
                        label={tr('mc92843ec192c', { v0: s.name })}
                        value={s.enabled}
                        onChange={(enabled) => void act('skill.save', { ...s, enabled })}
                      />
                    </header>
                    <h3>{s.name}</h3>
                    <p>{s.description}</p>
                    <footer>
                      <span>
                        {s.agentIds.length}
                        {tr('m02a0754fddbf')}
                        {s.agentIds.length === 1 ? '' : tr('m043a718774c5')}
                      </span>
                      <button
                        onClick={async () => {
                          try {
                            const bundle = await command('skill.export', { id: s.id });
                            const a = document.createElement('a');
                            a.href = 'data:application/zip;base64,' + bundle.base64;
                            a.download = bundle.name;
                            a.click();
                          } catch (e: any) {
                            notify(e.message);
                          }
                        }}
                      >
                        {tr('me4fd2629b1f0')}
                      </button>
                      <button onClick={() => setEditor(s)}>
                        {tr('m20da5974bcee')}
                        <Icon name="arrow" size="var(--size-12px)" />
                      </button>
                    </footer>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </Show>
        <Show when={tab() === 'Files'}>
          <button
            disabled={!query() && !libraryAgent() && !recent() && !folderFilter()}
            onClick={() => {
              clearScope();
              setQuery('');
            }}
          >
            {tr('r16LibraryClear')}
          </button>
          <FileLibrary
            agentId={libraryAgent() || undefined}
            recent={recent()}
            folder={folderFilter()}
            query={query()}
            onScopeChange={(scope) => {
              setLibraryAgent(scope.agentId);
              setRecent(scope.recent);
              setFolderFilter(scope.folder);
            }}
          />
        </Show>
        <Show when={tab() === 'MCP servers'}>
          <McpSettings />
        </Show>
        <Show when={editor() !== undefined}>
          <SkillForm skill={editor() || undefined} onClose={() => setEditor(undefined)} />
        </Show>
      </div>
    </div>
  );
}
function SkillForm(props: { agentId?: string; skill?: Skill; onClose: () => void }) {
  const s = props.skill;
  const [name, setName] = createSignal(s?.name || '');
  const [description, setDescription] = createSignal(s?.description || '');
  const [content, setContent] = createSignal(s?.content || '');
  const [ids, setIds] = createSignal<string[]>(
    s?.agentIds || (props.agentId ? [props.agentId] : []),
  );
  return (
    <Modal
      title={s ? tr('m20da5974bcee') : tr('m35bf8fff2fe9')}
      description={tr('mda4dbaa5e777')}
      onClose={props.onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await act('skill.save', {
              id: s?.id,
              name: name(),
              description: description(),
              content: content(),
              agentIds: ids(),
              enabled: s?.enabled ?? true,
            })
          )
            props.onClose();
        }}
      >
        <Field label={tr('m0fbb6f49b868')} hint="Lowercase words joined by hyphens.">
          <input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
            placeholder={tr('md1e7f167e624')}
          />
        </Field>
        <Field label={tr('m526e0087cc3f')}>
          <input
            required
            maxlength={1024}
            value={description()}
            onInput={(e) => setDescription(e.currentTarget.value)}
            placeholder={tr('md7a53c896039')}
          />
        </Field>
        <Field label={tr('m021e85a09ff2')}>
          <textarea
            required
            rows={6}
            maxlength={32000}
            value={content()}
            onInput={(e) => setContent(e.currentTarget.value)}
            placeholder={tr('m292aa3c14272')}
          />
        </Field>
        <Field label={tr('m3e07c5965120')}>
          <div class="member-picker">
            <For each={snapshot()?.agents}>
              {(a) => (
                <label>
                  <input
                    type="checkbox"
                    checked={ids().includes(a.id)}
                    onChange={(e) =>
                      setIds((v) =>
                        e.currentTarget.checked ? [...v, a.id] : v.filter((id) => id !== a.id),
                      )
                    }
                  />
                  <Avatar
                    id={a.id}
                    eyes={a.avatarEyes}
                    finish={a.avatarStyle}
                    hue={a.hue}
                    size="var(--size-24px)"
                  />
                  {a.name}
                </label>
              )}
            </For>
          </div>
        </Field>
        <footer class="modal-footer">
          <Show when={s}>
            <button
              class="danger"
              type="button"
              style={{ 'margin-right': 'auto' }}
              onClick={async () => {
                if (await act('skill.delete', { id: s!.id })) props.onClose();
              }}
            >
              {tr('md60d2a2ab6b4')}
            </button>
          </Show>
          <button class="subtle" type="button" onClick={props.onClose}>
            {tr('m19766ed6ccb2')}
          </button>
          <button class="primary">{tr('m1d92b781be25')}</button>
        </footer>
      </form>
    </Modal>
  );
}
export function Vault() {
  const [editor, setEditor] = createSignal<VaultItem | null | undefined>();
  const [query, setQuery] = createSignal('');
  const [kind, setKind] = createSignal('All');
  const [newKind, setNewKind] = createSignal<VaultItem['kind']>('login');
  const [showTypes, setShowTypes] = createSignal(false);
  const types = [
    ['login', 'Logins'],
    ['apiKey', 'API keys'],
    ['contact', 'Contacts'],
    ['card', 'Cards'],
  ] as const;
  const openNew = (value: VaultItem['kind']) => {
    setNewKind(value);
    setShowTypes(false);
    setEditor(null);
  };
  const items = () =>
    snapshot()?.vault.filter(
      (v) =>
        (kind() === 'All' || v.kind === kind()) &&
        `${v.name} ${v.website}`.toLowerCase().includes(query().toLowerCase()),
    ) || [];
  return (
    <div class="page-content">
      <div class="page-heading">
        <div>
          <div class="eyebrow">{tr('meacf7fad30a1')}</div>
          <h1>{tr('m17491ebb9181')}</h1>
          <p>{tr('m7364bfefed5e')}</p>
        </div>
        <div class="vault-new">
          <button
            class="primary"
            onClick={() => openNew(kind() === 'All' ? 'login' : (kind() as VaultItem['kind']))}
          >
            <Icon name="plus" size="var(--size-14px)" />
            {tr('md1a0b329a72b')}
          </button>
          <button
            aria-label={tr('r16VaultChooseType')}
            aria-expanded={showTypes()}
            onClick={() => setShowTypes(!showTypes())}
          >
            ▾
          </button>
        </div>
      </div>
      <Show when={showTypes()}>
        <div class="vault-type-options" role="group" aria-label={tr('r16VaultChooseType')}>
          <For each={types}>
            {([value, name]) => (
              <button onClick={() => openNew(value)}>{displayLabel(name)}</button>
            )}
          </For>
        </div>
      </Show>
      <div class="vault-banner">
        <span>
          <Icon name="shield" size="var(--size-27px)" />
        </span>
        <div>
          <h3>{tr('m65614b9325db')}</h3>
          <p>{tr('m6940787c1fbe')}</p>
          <p class="vault-exposure" data-testid="vault-exposure">
            {tr('vaultExposure')}
          </p>
        </div>
        <Badge tone="green">{tr('mb2d3a9f25ad1')}</Badge>
      </div>
      <div class="list-toolbar">
        <div class="segment">
          <For
            each={[
              ['All', 'All items'],
              ['login', 'Logins'],
              ['apiKey', 'API keys'],
              ['contact', 'Contacts'],
              ['card', 'Cards'],
            ]}
          >
            {([v, label]) => (
              <button
                aria-pressed={kind() === v}
                classList={{ active: kind() === v }}
                onClick={() => setKind(v)}
              >
                {displayLabel(label)}{' '}
                <Badge>
                  {
                    (snapshot()?.vault || []).filter((item) => v === 'All' || item.kind === v)
                      .length
                  }
                </Badge>
              </button>
            )}
          </For>
        </div>
        <label class="page-search">
          <Icon name="search" size="var(--size-14px)" />
          <input
            placeholder={tr('mf29361dfbac0')}
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
      </div>
      <Show
        when={items().length}
        fallback={
          <Empty icon="lock" title={tr('m0f76466a38c1')} description={tr('m8eb286ec3ae0')} />
        }
      >
        <div class="record-list">
          <For each={items()}>
            {(v) => (
              <div>
                <span class="list-icon">
                  <Icon
                    name={
                      v.kind === 'login'
                        ? 'lock'
                        : v.kind === 'apiKey'
                          ? 'terminal'
                          : v.kind === 'contact'
                            ? 'users'
                            : 'shield'
                    }
                    size="var(--size-18px)"
                  />
                </span>
                <button class="record-title" onClick={() => setEditor(v)}>
                  <strong>{v.name}</strong>
                  <small>{v.website || v.username || v.kind}</small>
                </button>
                <span class="secret-dots">••••••••</span>
                <IconButton
                  icon="edit"
                  label={tr('meab6cca5fe7d', { v0: v.name })}
                  onClick={() => setEditor(v)}
                />
                <IconButton
                  icon="trash"
                  label={tr('m3468c78743f0', { v0: v.name })}
                  onClick={() => void act('vault.delete', { id: v.id })}
                />
              </div>
            )}
          </For>
        </div>
      </Show>
      <div class="notice">
        <Icon name="circle" size="var(--size-14px)" />
        {tr('mf1790d9a217b')}
      </div>
      <Show when={editor() !== undefined}>
        <VaultForm
          item={editor() || undefined}
          initialKind={newKind()}
          onClose={() => setEditor(undefined)}
        />
      </Show>
    </div>
  );
}
function VaultForm(props: {
  item?: VaultItem;
  initialKind?: VaultItem['kind'];
  onClose: () => void;
}) {
  const v = props.item;
  const [name, setName] = createSignal(v?.name || '');
  const [kind, setKind] = createSignal(v?.kind || props.initialKind || 'login');
  const [username, setUsername] = createSignal(v?.username || '');
  const [website, setWebsite] = createSignal(v?.website || '');
  const [secret, setSecret] = createSignal('');
  const [notes, setNotes] = createSignal('');
  const [saving, setSaving] = createSignal(false);
  const [applied, setApplied] = createSignal(false);
  const [error, setError] = createSignal('');
  const close = () => {
    if (!saving()) props.onClose();
  };
  const save = async () => {
    if (saving()) return;
    setSaving(true);
    setError('');
    try {
      if (!applied()) {
        await command('vault.save', {
          id: v?.id,
          name: name(),
          kind: kind(),
          username: username(),
          website: website(),
          ...(secret() ? { secret: secret() } : {}),
          ...(notes() ? { notes: notes() } : {}),
        });
        setApplied(true);
        setSecret('');
        setNotes('');
      }
      setSnapshot(await command<Snapshot>('workspace.snapshot'));
      props.onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      title={v ? tr('mdbd2965da2ce') : tr('ma6202093a250')}
      description={tr('mb8adab15ef04')}
      onClose={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await save();
        }}
      >
        <Show when={error()}>
          <p role="alert">{error()}</p>
        </Show>
        <Show when={applied()}>
          <p role="status">{tr('r16VaultSavedRefresh')}</p>
          <button type="button" disabled={saving()} onClick={() => void save()}>
            {tr('m0e9161011702')}
          </button>
        </Show>
        <fieldset class="provider-form-fields" disabled={saving() || applied()}>
          <div class="form-grid">
            <Field label={tr('mdcd1d5223f73')}>
              <input
                required
                value={name()}
                onInput={(e) => setName(e.currentTarget.value)}
                placeholder={tr('md8771adbe909')}
              />
            </Field>
            <Field label={tr('mbaaddf70fb5d')}>
              <select
                value={kind()}
                onChange={(e) => setKind(e.currentTarget.value as VaultItem['kind'])}
              >
                <option value="login">{tr('m9d6322c1f4d9')}</option>
                <option value="apiKey">{tr('m16f0ee47f993')}</option>
                <option value="contact">{tr('m2b5c3d26721a')}</option>
                <option value="card">{tr('mbe3702e3f1af')}</option>
              </select>
            </Field>
          </div>
          <p class="notice">
            {tr(kind() === 'login' ? 'r16VaultLoginBoundary' : 'r16VaultKeyBoundary')}
          </p>
          <Show when={kind() === 'apiKey'}>
            <button type="button" disabled>
              {tr('r16VaultKeyFile')}
            </button>
          </Show>
          <Field label={tr('m12143faa8b88')}>
            <input
              value={website()}
              onInput={(e) => setWebsite(e.currentTarget.value)}
              placeholder={tr('m100680ad546c')}
            />
          </Field>
          <Field label={tr('mead98e712930')}>
            <input
              autocomplete="off"
              value={username()}
              onInput={(e) => setUsername(e.currentTarget.value)}
            />
          </Field>
          <Field
            label={
              kind() === 'login'
                ? tr('me7cf3ef4f17c')
                : kind() === 'apiKey'
                  ? tr('m16f0ee47f993')
                  : tr('m9bfa4072cf6c')
            }
            hint={
              v ? 'Leave blank to keep the saved value.' : 'Only encrypted ciphertext is saved.'
            }
          >
            <input
              required={!v}
              type="password"
              autocomplete="new-password"
              value={secret()}
              onInput={(e) => setSecret(e.currentTarget.value)}
              placeholder={v ? tr('m6becb7727529') : tr('m60a9a2df8de3')}
            />
          </Field>
          <Field label={tr('mcb2c981a9512')}>
            <textarea
              value={notes()}
              onInput={(e) => setNotes(e.currentTarget.value)}
              rows={2}
              placeholder={v ? tr('m0ab1cb0e9f19') : ''}
            />
          </Field>
          <footer class="modal-footer">
            <button type="button" class="subtle" onClick={close}>
              {tr('m19766ed6ccb2')}
            </button>
            <button class="primary">
              <Icon name="lock" size="var(--size-14px)" />
              {tr('mad3d9699142e')}
            </button>
          </footer>
        </fieldset>
      </form>
    </Modal>
  );
}

export function SkillsDialog(props: { agentId?: string; onClose: () => void }) {
  const [tab, setTab] = createSignal('All');
  const [query, setQuery] = createSignal('');
  const [editor, setEditor] = createSignal<Skill | null | undefined>();
  const skills = () =>
    snapshot()?.skills.filter(
      (s) =>
        (!props.agentId || s.agentIds.includes(props.agentId)) &&
        (tab() !== 'Enabled' || s.enabled) &&
        (tab() !== 'Local' || s.origin !== 'catalog') &&
        `${s.name} ${s.description}`.toLowerCase().includes(query().toLowerCase()),
    ) || [];
  return (
    <Modal title={tr('m66d0f523a379')} onClose={props.onClose}>
      <div class="skills-dialog">
        <div class="skills-toolbar">
          <div class="segment">
            <For each={['All', 'Local', 'Enabled']}>
              {(t) => (
                <button classList={{ active: tab() === t }} onClick={() => setTab(t)}>
                  {displayLabel(t)}
                </button>
              )}
            </For>
          </div>
          <button class="primary small" onClick={() => setEditor(null)}>
            {tr('m1a9030082a20')}
          </button>
        </div>
        <label class="skills-search">
          <Icon name="search" size="var(--size-13px)" />
          <input
            aria-label={tr('m76c02b7eddca')}
            placeholder={tr('m76c02b7eddca')}
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <For each={skills()}>
          {(s) => (
            <div class="skill-list-row">
              <span class="skill-list-icon">
                <Icon name="file" size="var(--size-18px)" />
              </span>
              <button onClick={() => setEditor(s)}>
                <strong>{s.name}</strong>
                <small>{s.description}</small>
                <Show when={s.origin !== 'catalog'}>
                  <small>{`v${s.revision}`}</small>
                </Show>
              </button>
              <Toggle
                label={tr('mc92843ec192c', { v0: s.name })}
                value={s.enabled}
                onChange={(enabled) => void act('skill.save', { ...s, enabled })}
              />
            </div>
          )}
        </For>
        <Show when={!skills().length}>
          <p class="skills-empty">{tr('m32ae9b80f832')}</p>
        </Show>
      </div>
      <Show when={editor() !== undefined}>
        <SkillForm
          agentId={props.agentId}
          skill={editor() || undefined}
          onClose={() => setEditor(undefined)}
        />
      </Show>
    </Modal>
  );
}
