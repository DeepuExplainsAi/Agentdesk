import { createSignal, For, Show } from 'solid-js';
import { act, snapshot, notify } from '../api';
import { Modal, Field, Empty, IconButton, Badge } from './UI';
import Avatar from './Avatar';
import Icon from './Icon';
export function ChannelEditor(props: { onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = createSignal('');
  const [query, setQuery] = createSignal('');
  const [purpose, setPurpose] = createSignal('');
  const [ids, setIds] = createSignal<string[]>([]);
  const [lead, setLead] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  return (
    <Modal
      title="New channel"

      onClose={props.onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const c = await act('channel.save', {
            name: name(),
            purpose: purpose(),
            agentIds: ids(),
            leadId: lead(),
          });
          setBusy(false);
          if (c) {
            props.onCreated(c.id);
            props.onClose();
          }
        }}
      >
        <Field label="Channel name">
          <input
            required
            maxlength={80}
            placeholder="Ex: Project Falcon"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </Field>
        <Field label="Purpose">
          <textarea
            placeholder="What are we working toward?"
            rows={2}
            value={purpose()}
            onInput={(e) => setPurpose(e.currentTarget.value)}
          />
        </Field>
        <Field label="Add agents">
          <label class="page-search">
            <Icon name="search" size="var(--size-16px)" />
            <input
              aria-label="Search channel agents"
              placeholder="Search agents"
              value={query()}
              onInput={(e) => setQuery(e.currentTarget.value)}
            />
          </label>
          <div class="member-picker">
            <For
              each={snapshot()?.agents.filter((a) =>
                `${a.name} ${a.title}`.toLowerCase().includes(query().toLowerCase()),
              )}
            >
              {(a) => (
                <label>
                  <input
                    type="checkbox"
                    checked={ids().includes(a.id)}
                    onChange={(e) => {
                      const next = e.currentTarget.checked
                        ? [...ids(), a.id]
                        : ids().filter((id) => id !== a.id);
                      setIds(next);
                      if (!next.includes(lead())) setLead(next[0] || '');
                    }}
                  />
                  <Avatar hue={a.hue} shape={a.shape} size="var(--size-22px)" />
                  <span class="channel-member" title={`${a.name} · ${a.title}`}>
                    <span class="channel-member-name">{a.name}</span>
                    <small>{a.title}</small>
                  </span>
                </label>
              )}
            </For>
          </div>
        </Field>
        <Field
          label="Lead agent"
          hint="The lead answers unless you @mention another channel member."
        >
          <select required value={lead()} onChange={(e) => setLead(e.currentTarget.value)}>
            <option value="">Choose a lead</option>
            <For each={snapshot()?.agents.filter((a) => ids().includes(a.id))}>
              {(a) => <option value={a.id}>{a.name}</option>}
            </For>
          </select>
        </Field>
        <footer class="modal-footer">
          <button type="button" class="subtle" onClick={props.onClose}>
            Cancel
          </button>
          <button class="primary" disabled={busy() || !ids().length || !lead()}>
            Create channel
            <Icon name="hash" size="var(--size-14px)" />
          </button>
        </footer>
      </form>
    </Modal>
  );
}
export function Threads(props: { onOpen: (agentId: string, threadId: string) => void }) {
  const [task, setTask] = createSignal('');
  const [assignee, setAssignee] = createSignal(snapshot()?.agents[0]?.id || '');
  const [sending, setSending] = createSignal(false);
  const [query, setQuery] = createSignal('');
  const [archived, setArchived] = createSignal(false);
  const [rename, setRename] = createSignal('');
  const threads = () =>
    snapshot()?.threads.filter(
      (t) => t.archived === archived() && t.name.toLowerCase().includes(query().toLowerCase()),
    ) || [];
  return (
    <div class="page-content threads-page">
      <div class="page-heading">
        <div>
          <div class="eyebrow">FOLLOW A DIFFERENT THREAD</div>
          <h1>
            <span class="thread-muted-heading">Hand off the work.</span>
            <br />
            Come back to an <span>answer.</span>
          </h1>
          <p>
            Your agents work in threads side by side.
            <br />
            Each answer waits here for you.
          </p>
        </div>
        <Badge>{threads().length} threads</Badge>
      </div>
      <form
        class="thread-task"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!task().trim() || !assignee() || sending()) return;
          setSending(true);
          try {
            const thread = await act('thread.create', {
              agentId: assignee(),
              name: task().trim().slice(0, 80),
            });
            if (thread) {
              await act('message.send', {
                agentId: assignee(),
                clientMessageId: crypto.randomUUID(),
                conversationId: thread.id,
                text: task().trim(),
              });
              props.onOpen(assignee(), thread.id);
            }
          } catch {
            notify('Unable to start this thread.');
          } finally {
            setSending(false);
          }
        }}
      >
        <select
          aria-label="Thread agent"
          value={assignee()}
          onChange={(e) => setAssignee(e.currentTarget.value)}
        >
          <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
        </select>
        <input
          aria-label="Thread task"
          placeholder="What do you want done?"
          required
          value={task()}
          onInput={(e) => setTask(e.currentTarget.value)}
        />
        <button disabled={!task().trim() || !assignee() || sending()} aria-label="Start thread">
          <Icon name="up" size="var(--size-18px)" />
        </button>
      </form>
      <div class="list-toolbar">
        <label class="page-search">
          <Icon name="search" size="var(--size-15px)" />
          <input
            placeholder="Search threads"
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <div class="segment">
          <button classList={{ active: !archived() }} onClick={() => setArchived(false)}>
            Active
          </button>
          <button classList={{ active: archived() }} onClick={() => setArchived(true)}>
            Archived
          </button>
        </div>
      </div>
      <Show
        when={threads().length}
        fallback={
          <Empty
            icon="branch"
            title="Follow your curiosity"
            description="Start a new thread from any agent’s conversation. It gets its own history and queue."
          />
        }
      >
        <div class="record-list">
          <For each={threads()}>
            {(t) => (
              <div>
                <span class="list-icon">
                  <Icon name="branch" size="var(--size-19px)" />
                </span>
                <button class="record-title" onClick={() => props.onOpen(t.agentId, t.id)}>
                  <strong>{t.name}</strong>
                  <small>
                    {snapshot()?.agents.find((a) => a.id === t.agentId)?.name} ·{' '}
                    {new Date(t.createdAt).toLocaleDateString()}
                  </small>
                </button>
                <IconButton
                  icon="edit"
                  label={`Rename ${t.name}`}
                  onClick={() => setRename(t.id)}
                />
                <IconButton
                  icon={archived() ? 'undo' : 'folder'}
                  label={archived() ? 'Restore thread' : 'Archive thread'}
                  onClick={() => void act('thread.update', { id: t.id, archived: !archived() })}
                />
                <IconButton
                  icon="trash"
                  label={`Delete ${t.name}`}
                  onClick={() => void act('thread.delete', { id: t.id })}
                />
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={rename()}>
        <Rename id={rename()} onClose={() => setRename('')} />
      </Show>
    </div>
  );
}
function Rename(props: { id: string; onClose: () => void }) {
  const [value, setValue] = createSignal(
    snapshot()?.threads.find((t) => t.id === props.id)?.name || '',
  );
  return (
    <Modal title="Rename thread" onClose={props.onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await act('thread.update', { id: props.id, name: value() });
          if (r) props.onClose();
        }}
      >
        <Field label="Thread name">
          <input required value={value()} onInput={(e) => setValue(e.currentTarget.value)} />
        </Field>
        <footer class="modal-footer">
          <button class="primary">Save</button>
        </footer>
      </form>
    </Modal>
  );
}
