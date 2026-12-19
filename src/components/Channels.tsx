import { threadActivity, threadHasWork, type ThreadActivity } from '../../shared/thread-activity';
import { t as tr, threadLabel, label as displayLabel } from '../i18n';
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
      title={tr('mce76c3421007')}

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
        <Field label={tr('m2fe4a2e8225a')}>
          <input
            required
            maxlength={80}
            placeholder={tr('m8dd5e9c55675')}
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </Field>
        <Field label={tr('md4e8830a71c7')}>
          <textarea
            placeholder={tr('mb7a18bbab88d')}
            rows={2}
            value={purpose()}
            onInput={(e) => setPurpose(e.currentTarget.value)}
          />
        </Field>
        <Field label={tr('mb66ec4b22709')}>
          <label class="page-search">
            <Icon name="search" size="var(--size-16px)" />
            <input
              aria-label={tr('m0b5cb29a2ecf')}
              placeholder={tr('m212fd04a1d20')}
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
                  <Avatar
                    id={a.id}
                    eyes={a.avatarEyes}
                    finish={a.avatarStyle}
                    hue={a.hue}
                    shape={a.shape}
                    size="var(--size-22px)"
                  />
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
          label={tr('m65a9d04e0448')}
          hint="The lead answers unless you @mention another channel member."
        >
          <select required value={lead()} onChange={(e) => setLead(e.currentTarget.value)}>
            <option value="">{tr('m3f33ced7a712')}</option>
            <For each={snapshot()?.agents.filter((a) => ids().includes(a.id))}>
              {(a) => <option value={a.id}>{a.name}</option>}
            </For>
          </select>
        </Field>
        <footer class="modal-footer">
          <button type="button" class="subtle" onClick={props.onClose}>
            {tr('m19766ed6ccb2')}
          </button>
          <button class="primary" disabled={busy() || !ids().length || !lead()}>
            {tr('mf0f88317a422')}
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
  const groups: [ThreadActivity, string][] = [
    ['needs-you', 'r16NeedsYou'],
    ['working', 'ma92f0449a9f7'],
    ['waiting', 'r16ThreadWaiting'],
    ['ready', 'm5fa7aac5375c'],
  ];
  const activity = (thread: { id: string }) =>
    threadActivity(thread, snapshot()?.deliveries || [], snapshot()?.questions || []);
  const threads = () =>
    snapshot()?.threads.filter(
      (t) =>
        t.archived === archived() && threadLabel(t).toLowerCase().includes(query().toLowerCase()),
    ) || [];
  return (
    <div class="page-content threads-page">
      <div class="page-heading">
        <div>
          <div class="eyebrow">{tr('mde9391dcb9b5')}</div>
          <h1>
            <span class="thread-muted-heading">{tr('mcde3f4aa1211')}</span>
            <br />
            {tr('m1d3252f015a3')}
            <span>{tr('mb277a40b9964')}</span>
          </h1>
          <p>
            {tr('m5ceee2f82183')}
            <br />
            {tr('mb4f837e6884f')}
          </p>
        </div>
        <Badge>
          {threads().length}
          {tr('m161140ad4b03')}
        </Badge>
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
            notify(tr('me7cc2020d584'));
          } finally {
            setSending(false);
          }
        }}
      >
        <select
          aria-label={tr('mea2d6eda661e')}
          disabled={!snapshot()?.agents.length}
          title={!snapshot()?.agents.length ? tr('mbcdc1892bdd9') : undefined}
          value={assignee()}
          onChange={(e) => setAssignee(e.currentTarget.value)}
        >
          <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
        </select>
        <input
          aria-label={tr('md776c8c048a7')}
          placeholder={tr('m1fc2c9053861')}
          required
          value={task()}
          onInput={(e) => setTask(e.currentTarget.value)}
        />
        <button
          disabled={!task().trim() || !assignee() || sending()}
          aria-label={tr('m71984a2e5a3a')}
        >
          <Icon name="up" size="var(--size-18px)" />
        </button>
      </form>
      <div class="list-toolbar">
        <label class="page-search">
          <Icon name="search" size="var(--size-15px)" />
          <input
            placeholder={tr('m560d3e826c41')}
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <div class="segment">
          <button classList={{ active: !archived() }} onClick={() => setArchived(false)}>
            {tr('m92340695899b')}
          </button>
          <button classList={{ active: archived() }} onClick={() => setArchived(true)}>
            {tr('mbdb86505f806')}
          </button>
        </div>
      </div>
      <Show when={threads().some((t) => threadHasWork(t, snapshot()?.deliveries || []))}>
        <p class="notice">{tr('r16ThreadBusyDelete')}</p>
      </Show>
      <Show
        when={threads().length}
        fallback={
          <Empty icon="branch" title={tr('m67b293f225e4')} description={tr('m5d8a3490a3ee')} />
        }
      >
        <For each={groups}>
          {([group, label]) => (
            <Show when={threads().some((t) => activity(t) === group)}>
              <section class="thread-activity-group" aria-label={tr(label)}>
                <h2>
                  {tr(label)} <Badge>{threads().filter((t) => activity(t) === group).length}</Badge>
                </h2>
                <div class="record-list">
                  <For each={threads().filter((t) => activity(t) === group)}>
                    {(t) => (
                      <div>
                        <span class="list-icon">
                          <Icon name="branch" size="var(--size-19px)" />
                        </span>
                        <button class="record-title" onClick={() => props.onOpen(t.agentId, t.id)}>
                          <strong>{threadLabel(t)}</strong>
                          <small>
                            {snapshot()?.agents.find((a) => a.id === t.agentId)?.name} ·{' '}
                            {new Date(t.createdAt).toLocaleDateString()}
                          </small>
                          <For
                            each={(snapshot()?.deliveries || [])
                              .filter((d) => d.conversationId === t.id)
                              .slice(-1)}
                          >
                            {(d) => (
                              <small role={d.status === 'error' ? 'alert' : 'status'}>
                                {d.error ||
                                  (d.contextState === 'compacting'
                                    ? tr('m67afcd229f27')
                                    : d.workSteps?.filter((s) => s.outcome === 'running').at(-1)
                                        ?.tool) ||
                                  displayLabel(d.status)}
                              </small>
                            )}
                          </For>
                        </button>
                        <IconButton
                          icon="edit"
                          label={tr('m9ce44b301f71', { v0: threadLabel(t) })}
                          onClick={() => setRename(t.id)}
                        />
                        <IconButton
                          icon={archived() ? 'undo' : 'folder'}
                          label={archived() ? tr('m59af039e5c71') : tr('mf3d74c1a1b86')}
                          onClick={() =>
                            void act('thread.update', { id: t.id, archived: !archived() })
                          }
                        />
                        <IconButton
                          icon="trash"
                          label={tr('m3468c78743f0', { v0: threadLabel(t) })}
                          disabled={threadHasWork(t, snapshot()?.deliveries || [])}
                          onClick={() => void act('thread.delete', { id: t.id })}
                        />
                      </div>
                    )}
                  </For>
                </div>
              </section>
            </Show>
          )}
        </For>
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
    <Modal title={tr('m6930c8d1fc4f')} onClose={props.onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await act('thread.update', { id: props.id, name: value() });
          if (r) props.onClose();
        }}
      >
        <Field label={tr('m2c22ec3eab92')}>
          <input required value={value()} onInput={(e) => setValue(e.currentTarget.value)} />
        </Field>
        <footer class="modal-footer">
          <button class="primary">{tr('m1509f561f241')}</button>
        </footer>
      </form>
    </Modal>
  );
}
