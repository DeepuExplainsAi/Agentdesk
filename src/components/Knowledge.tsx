import { McpSettings } from './Integrations';
import { createSignal, createMemo, For, Show } from 'solid-js';
import type { Memory, Skill, VaultItem } from '../../shared/types';
import { snapshot, act, notify, command } from '../api';
import Icon from './Icon';
import Avatar from './Avatar';
import { Badge, Empty, Field, Modal, IconButton, Toggle } from './UI';
export function Memories() {
  const [editor, setEditor] = createSignal<Memory | null | undefined>();
  const [query, setQuery] = createSignal('');
  const [agent, setAgent] = createSignal('');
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
          <div class="eyebrow">THE LITTLE THINGS THAT MATTER</div>
          <h1>A team that remembers.</h1>
          <p>Your preferences, your context, your way of doing things. Never start from zero.</p>
        </div>
        <button
          class="primary"
          onClick={() =>
            snapshot()?.agents.length ? setEditor(null) : notify('Create an agent first.')
          }
        >
          <Icon name="plus" size="var(--size-14px)" />
          Add memory
        </button>
      </div>
      <div class="knowledge-banner">
        <div class="knowledge-art">
          ✧<span>✦</span>
        </div>
        <div>
          <h3>A little context goes a long way.</h3>
          <p>
            Save the things you want your teammates to know. Choose what they always keep in mind.
          </p>
        </div>
        <Badge>ON THIS COMPUTER</Badge>
      </div>
      <div class="list-toolbar">
        <label class="page-search">
          <Icon name="search" size="var(--size-15px)" />
          <input
            placeholder="Search memories"
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <select
          class="filter-select"
          aria-label="Filter memories by agent"
          value={agent()}
          onChange={(e) => setAgent(e.currentTarget.value)}
        >
          <option value="">All agents</option>
          <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
        </select>
      </div>
      <Show
        when={memories().length}
        fallback={
          <Empty
            icon="sparkles"
            title="Good to know. Easy to remember."
            description="Add a useful detail about your work, your preferences, or the people you work with."
          />
        }
      >
        <For each={[true, false]}>
          {(always) => (
            <Show when={memories().some((m) => m.always === always)}>
              <div class="section-heading space">
                <h2>{always ? 'Always used' : 'Used when relevant'}</h2>
                <Badge>{memories().filter((m) => m.always === always).length} memories</Badge>
              </div>
              <div class="memory-grid">
                <For each={memories().filter((m) => m.always === always)}>
                  {(m) => {
                    const a = () => snapshot()?.agents.find((a) => a.id === m.agentId);
                    return (
                      <article class="memory-card">
                        <div>
                          <Badge>{always ? 'Always in context' : 'Saved for reference'}</Badge>
                          <div>
                            <IconButton
                              icon="edit"
                              label="Edit memory"
                              onClick={() => setEditor(m)}
                            />
                            <IconButton
                              icon="trash"
                              label="Delete memory"
                              onClick={async () => {
                                if (await act('memory.delete', { id: m.id })) setDeleted(m);
                              }}
                            />
                          </div>
                        </div>
                        <p>{m.text}</p>
                        <footer>
                          <Avatar hue={a()?.hue} shape={a()?.shape} size="var(--size-21px)" />
                          <span>{a()?.name}</span>
                          <small>Added manually</small>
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
            Clear all memories for this agent
          </button>
        </Show>
      </Show>
      <Show when={deleted()}>
        <div class="inline-undo">
          <span>Memory deleted.</span>
          <button
            onClick={async () => {
              const m = deleted()!;
              await act('memory.save', { agentId: m.agentId, text: m.text, always: m.always });
              setDeleted(undefined);
            }}
          >
            Undo
          </button>
          <IconButton icon="close" label="Dismiss undo" onClick={() => setDeleted(undefined)} />
        </div>
      </Show>
      <Show when={editor() !== undefined}>
        <MemoryForm memory={editor() || undefined} onClose={() => setEditor(undefined)} />
      </Show>
      <Show when={clear()}>
        <Modal
          title="Clear these memories?"
          description="This removes every memory for the selected agent. Other agents are not affected."
          onClose={() => setClear(false)}
        >
          <footer class="modal-footer">
            <button class="subtle" onClick={() => setClear(false)}>
              Keep memories
            </button>
            <button
              class="danger-button"
              onClick={async () => {
                await act('memory.clear', { agentId: agent() });
                setClear(false);
              }}
            >
              Clear memories
            </button>
          </footer>
        </Modal>
      </Show>
    </div>
  );
}
function MemoryForm(props: { memory?: Memory; onClose: () => void }) {
  const m = props.memory;
  const [text, setText] = createSignal(m?.text || '');
  const [agent, setAgent] = createSignal(m?.agentId || snapshot()?.agents[0]?.id || '');
  const [always, setAlways] = createSignal(m?.always ?? true);
  return (
    <Modal
      title={m ? 'Edit memory' : 'Something worth remembering'}
      description="Keep it specific. A useful fact is better than a long story."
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
            })
          )
            props.onClose();
        }}
      >
        <Field label="Remember this">
          <textarea
            required
            maxlength={4000}
            rows={4}
            placeholder="e.g. I prefer concise answers with a clear next step."
            value={text()}
            onInput={(e) => setText(e.currentTarget.value)}
          />
        </Field>
        <Field label="For this teammate">
          <select disabled={!!m} value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <div class="setting-row">
          <span>
            <strong>Use in every chat</strong>
            <small>Always included in connected model context.</small>
          </span>
          <Toggle label="Use in every chat" value={always()} onChange={setAlways} />
        </div>
        <Show when={!always()}>
          <div class="notice">
            Saved for reference. Automatic relevance retrieval is coming soon; this memory is not
            sent automatically.
          </div>
        </Show>
        <footer class="modal-footer">
          <button class="subtle" type="button" onClick={props.onClose}>
            Cancel
          </button>
          <button class="primary">Save memory</button>
        </footer>
      </form>
    </Modal>
  );
}
export function Library() {
  const [editor, setEditor] = createSignal<Skill | null | undefined>();
  const [tab, setTab] = createSignal('Files');
  const [query, setQuery] = createSignal('');
  const skills = () =>
    snapshot()?.skills.filter((s) =>
      `${s.name} ${s.description}`.toLowerCase().includes(query().toLowerCase()),
    ) || [];
  return (
    <div class="library-workspace">
      <nav class="library-nav" aria-label="Library sections">
        <label class="page-search">
          <Icon name="search" size="var(--size-14px)" />
          <input
            aria-label="Search library"
            placeholder="Search library"
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <button classList={{ active: tab() === 'Files' }} onClick={() => setTab('Files')}>
          <Icon name="folder" size="var(--size-14px)" />
          All files
        </button>
        <button
          onClick={() => {
            setTab('Files');
            notify('Coming soon · Recent file filtering.');
          }}
        >
          <Icon name="clock" size="var(--size-14px)" />
          Recent
        </button>
        <button
          onClick={() => {
            setTab('Files');
            notify('Coming soon · File-folder filters.');
          }}
        >
          <Icon name="folder" size="var(--size-14px)" />
          Not in a folder
        </button>
        <h3>Libraries</h3>
        <button aria-pressed={tab() === 'Skills'} onClick={() => setTab('Skills')}>
          <Icon name="sparkles" size="var(--size-14px)" />
          Skills
        </button>
        <button aria-pressed={tab() === 'MCP servers'} onClick={() => setTab('MCP servers')}>
          <Icon name="link" size="var(--size-14px)" />
          MCP servers
        </button>
        <h3>Agents</h3>
        <For each={snapshot()?.agents}>
          {(a) => (
            <button
              title={a.name}
              onClick={() => {
                setTab('Files');
                notify('Coming soon · Per-agent library view.');
              }}
            >
              <Avatar hue={a.hue} shape={a.shape} size="var(--size-18px)" />
              {a.name}
            </button>
          )}
        </For>
      </nav>
      <div class="page-content library-content" data-tab={tab()}>
        <div class="page-heading">
          <div>
            <div class="eyebrow">A LITTLE KNOW-HOW GOES A LONG WAY</div>
            <h1>{tab() === 'Files' ? 'All files' : tab()}</h1>
          </div>
          <Show when={tab() === 'Skills'}>
            <div>
              <label class="subtle">
                Import skill ZIP
                <input
                  type="file"
                  accept=".zip"
                  aria-label="Import skill ZIP"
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
                      notify('Skill bundle imported');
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
                Create skill
              </button>
            </div>
          </Show>
        </div>
        <div class="list-toolbar library-toolbar">
          <div class="segment">
            <For each={['Skills', 'Files', 'MCP servers']}>
              {(v) => (
                <button classList={{ active: tab() === v }} onClick={() => setTab(v)}>
                  {v}
                </button>
              )}
            </For>
          </div>
          <label class="page-search">
            <Icon name="search" size="var(--size-14px)" />
            <input
              placeholder="Search your library"
              value={query()}
              onInput={(e) => setQuery(e.currentTarget.value)}
            />
          </label>
        </div>
        <Show when={tab() === 'Skills'}>
          <Show
            when={skills().length}
            fallback={
              <Empty
                icon="library"
                title="A little expertise, on hand."
                description="Create a reusable skill and share it with your agents. Each revision stays safely in your local library."
              >
                <button class="subtle" onClick={() => setEditor(null)}>
                  Create your first skill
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
                      <Badge>LOCAL · v{s.revision}</Badge>
                      <Toggle
                        label={`Enable ${s.name}`}
                        value={s.enabled}
                        onChange={(enabled) => void act('skill.save', { ...s, enabled })}
                      />
                    </header>
                    <h3>{s.name}</h3>
                    <p>{s.description}</p>
                    <footer>
                      <span>
                        {s.agentIds.length} agent{s.agentIds.length === 1 ? '' : 's'}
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
                        Export ZIP
                      </button>
                      <button onClick={() => setEditor(s)}>
                        Edit skill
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
          <div class="record-list">
            <For
              each={snapshot()
                ?.messages.flatMap((m) => m.attachments || [])
                .filter((a) => a.name.toLowerCase().includes(query().toLowerCase()))}
            >
              {(a) => (
                <div>
                  <span class="list-icon">
                    <Icon name="file" size="var(--size-18px)" />
                  </span>
                  <span class="record-title">
                    <strong>{a.name}</strong>
                    <small>{Math.ceil(a.size / 1024)} KB · Chat attachment</small>
                  </span>
                  <a class="subtle small" href={a.content} download={a.name}>
                    Download
                    <Icon name="download" size="var(--size-12px)" />
                  </a>
                </div>
              )}
            </For>
          </div>
          <Show when={!snapshot()?.messages.some((m) => m.attachments?.length)}>
            <Empty
              icon="folder"
              title="No files yet"
              description="Files you attach and files agents make show here."
            />
          </Show>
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
function SkillForm(props: { skill?: Skill; onClose: () => void }) {
  const s = props.skill;
  const [name, setName] = createSignal(s?.name || '');
  const [description, setDescription] = createSignal(s?.description || '');
  const [content, setContent] = createSignal(s?.content || '');
  const [ids, setIds] = createSignal<string[]>(s?.agentIds || []);
  return (
    <Modal
      title={s ? 'Edit skill' : 'A skill worth sharing'}
      description="Write a focused, reusable set of instructions. We’ll create the SKILL.md file."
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
        <Field label="Skill name" hint="Lowercase words joined by hyphens.">
          <input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
            placeholder="e.g. thoughtful-code-review"
          />
        </Field>
        <Field label="Description">
          <input
            required
            maxlength={1024}
            value={description()}
            onInput={(e) => setDescription(e.currentTarget.value)}
            placeholder="When should this skill be used?"
          />
        </Field>
        <Field label="Instructions (Markdown)">
          <textarea
            required
            rows={6}
            maxlength={32000}
            value={content()}
            onInput={(e) => setContent(e.currentTarget.value)}
            placeholder="## When to use\n\n## Steps\n\n## Expected output"
          />
        </Field>
        <Field label="Add to teammates">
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
                  <Avatar hue={a.hue} size="var(--size-24px)" />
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
              Delete skill
            </button>
          </Show>
          <button class="subtle" type="button" onClick={props.onClose}>
            Cancel
          </button>
          <button class="primary">Save skill</button>
        </footer>
      </form>
    </Modal>
  );
}
export function Vault() {
  const [editor, setEditor] = createSignal<VaultItem | null | undefined>();
  const [query, setQuery] = createSignal('');
  const [kind, setKind] = createSignal('All');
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
          <div class="eyebrow">PRIVATE, BY DESIGN</div>
          <h1>The things you keep safe.</h1>
          <p>A secure place for the details that should stay on this computer.</p>
        </div>
        <button class="primary" onClick={() => setEditor(null)}>
          <Icon name="plus" size="var(--size-14px)" />
          Add item
        </button>
      </div>
      <div class="vault-banner">
        <span>
          <Icon name="shield" size="var(--size-27px)" />
        </span>
        <div>
          <h3>Your secrets stay secret.</h3>
          <p>
            AES-256-GCM encrypted. Never added to chat, sent to a model, or included in exports.
          </p>
        </div>
        <Badge tone="green">ENCRYPTED LOCALLY</Badge>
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
              <button classList={{ active: kind() === v }} onClick={() => setKind(v)}>
                {label}
              </button>
            )}
          </For>
        </div>
        <label class="page-search">
          <Icon name="search" size="var(--size-14px)" />
          <input
            placeholder="Search vault"
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
      </div>
      <Show
        when={items().length}
        fallback={
          <Empty
            icon="lock"
            title="Keep it close. Keep it safe."
            description="Add a login, API key, contact, or card. Secret values are encrypted and are never displayed back in the interface."
          />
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
                <IconButton icon="edit" label={`Edit ${v.name}`} onClick={() => setEditor(v)} />
                <IconButton
                  icon="trash"
                  label={`Delete ${v.name}`}
                  onClick={() => void act('vault.delete', { id: v.id })}
                />
              </div>
            )}
          </For>
        </div>
      </Show>
      <div class="notice">
        <Icon name="circle" size="var(--size-14px)" />
        Web vault storage is available. Browser secret handoff and external password managers are
        coming soon.
      </div>
      <Show when={editor() !== undefined}>
        <VaultForm item={editor() || undefined} onClose={() => setEditor(undefined)} />
      </Show>
    </div>
  );
}
function VaultForm(props: { item?: VaultItem; onClose: () => void }) {
  const v = props.item;
  const [name, setName] = createSignal(v?.name || '');
  const [kind, setKind] = createSignal(v?.kind || 'login');
  const [username, setUsername] = createSignal(v?.username || '');
  const [website, setWebsite] = createSignal(v?.website || '');
  const [secret, setSecret] = createSignal('');
  const [notes, setNotes] = createSignal('');
  return (
    <Modal
      title={v ? 'Edit secure item' : 'Keep something safe'}
      description="Secret values are encrypted and never returned to this interface."
      onClose={props.onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await act('vault.save', {
              id: v?.id,
              name: name(),
              kind: kind(),
              username: username(),
              website: website(),
              ...(secret() ? { secret: secret() } : {}),
              ...(notes() ? { notes: notes() } : {}),
            })
          )
            props.onClose();
        }}
      >
        <div class="form-grid">
          <Field label="Name">
            <input
              required
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
              placeholder="e.g. Work account"
            />
          </Field>
          <Field label="Type">
            <select
              value={kind()}
              onChange={(e) => setKind(e.currentTarget.value as VaultItem['kind'])}
            >
              <option value="login">Login</option>
              <option value="apiKey">API key</option>
              <option value="contact">Contact</option>
              <option value="card">Card</option>
            </select>
          </Field>
        </div>
        <Field label="Website (not secret)">
          <input
            value={website()}
            onInput={(e) => setWebsite(e.currentTarget.value)}
            placeholder="https://example.com"
          />
        </Field>
        <Field label="Username or label (not secret)">
          <input
            autocomplete="off"
            value={username()}
            onInput={(e) => setUsername(e.currentTarget.value)}
          />
        </Field>
        <Field
          label={
            kind() === 'login' ? 'Password' : kind() === 'apiKey' ? 'API key' : 'Private details'
          }
          hint={v ? 'Leave blank to keep the saved value.' : 'Only encrypted ciphertext is saved.'}
        >
          <input
            required={!v}
            type="password"
            autocomplete="new-password"
            value={secret()}
            onInput={(e) => setSecret(e.currentTarget.value)}
            placeholder={v ? 'Saved securely' : 'Enter a secret value'}
          />
        </Field>
        <Field label="Private notes (encrypted)">
          <textarea
            value={notes()}
            onInput={(e) => setNotes(e.currentTarget.value)}
            rows={2}
            placeholder={v ? 'Leave blank to keep saved notes' : ''}
          />
        </Field>
        <footer class="modal-footer">
          <button type="button" class="subtle" onClick={props.onClose}>
            Cancel
          </button>
          <button class="primary">
            <Icon name="lock" size="var(--size-14px)" />
            Save securely
          </button>
        </footer>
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
        `${s.name} ${s.description}`.toLowerCase().includes(query().toLowerCase()),
    ) || [];
  return (
    <Modal title="Skills" onClose={props.onClose}>
      <div class="skills-dialog">
        <div class="skills-toolbar">
          <div class="segment">
            <For each={['All', 'Local', 'Enabled']}>
              {(t) => (
                <button classList={{ active: tab() === t }} onClick={() => setTab(t)}>
                  {t}
                </button>
              )}
            </For>
          </div>
          <button class="primary small" onClick={() => setEditor(null)}>
            Create skill
          </button>
        </div>
        <label class="skills-search">
          <Icon name="search" size="var(--size-13px)" />
          <input
            aria-label="Search skills"
            placeholder="Search skills"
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
              </button>
              <Toggle
                label={`Enable ${s.name}`}
                value={s.enabled}
                onChange={(enabled) => void act('skill.save', { ...s, enabled })}
              />
            </div>
          )}
        </For>
        <Show when={!skills().length}>
          <p class="skills-empty">No skills yet</p>
        </Show>
      </div>
      <Show when={editor() !== undefined}>
        <SkillForm skill={editor() || undefined} onClose={() => setEditor(undefined)} />
      </Show>
    </Modal>
  );
}
