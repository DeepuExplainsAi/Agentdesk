import { createSignal, For, Show } from 'solid-js';
import type { Routine } from '../../shared/types';
import { snapshot, act, notify } from '../api';
import Avatar from './Avatar';
import Icon from './Icon';
import { IconButton, Toggle, Badge, Modal, Field, Empty } from './UI';
const format = (r: Routine) =>
  `${r.kind === 'cron' ? r.cron : r.kind[0].toUpperCase() + r.kind.slice(1)} · ${r.time} · ${r.timezone}`;
export default function Schedule() {
  const [editing, setEditing] = createSignal<Routine | null | undefined>();
  const [month, setMonth] = createSignal(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [view, setView] = createSignal('Calendar');
  const [agent, setAgent] = createSignal('');
  const routines = () =>
    snapshot()?.routines.filter((r) => !agent() || r.agentId === agent()) || [];
  const cells = () => {
    const start = new Date(month().getFullYear(), month().getMonth(), 1);
    start.setDate(1 - ((start.getDay() + 6) % 7));
    return Array.from(
      { length: 42 },
      (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
    );
  };
  return (
    <div class="page-content schedule-page">
      <div class="page-heading">
        <div>
          <div class="eyebrow">GOOD HABITS, ON AUTOPILOT</div>
          <h1>A rhythm for your work.</h1>
          <p>Set it up once. Let your teammates take it from here.</p>
        </div>
        <button
          class="primary"
          onClick={() =>
            snapshot()?.agents.length
              ? setEditing(null)
              : notify('Create an agent before adding a routine.')
          }
        >
          <Icon name="plus" size="var(--size-15px)" />
          New routine
        </button>
      </div>
      <div class="schedule-stats">
        <div>
          <span class="stat-icon">
            <Icon name="calendar" size="var(--size-18px)" />
          </span>
          <span>
            <strong>{routines().length}</strong>
            <small>Routines in your workspace</small>
          </span>
        </div>
        <div>
          <span class="stat-icon mint">
            <Icon name="zap" size="var(--size-18px)" />
          </span>
          <span>
            <strong>{routines().filter((r) => r.enabled).length}</strong>
            <small>Running on a schedule</small>
          </span>
        </div>
        <div>
          <span class="stat-icon amber">
            <Icon name="clock" size="var(--size-18px)" />
          </span>
          <span>
            <strong>{routines().filter((r) => r.lastRun).length}</strong>
            <small>Have run at least once</small>
          </span>
        </div>
      </div>
      <div class="calendar-toolbar">
        <div class="calendar-month">
          <h2>{month().toLocaleDateString([], { month: 'long', year: 'numeric' })}</h2>
          <IconButton
            icon="back"
            label="Previous month"
            onClick={() => setMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
          />
          <IconButton
            icon="arrow"
            label="Next month"
            onClick={() => setMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
          />
          <button
            class="subtle small"
            aria-pressed={
              month().getMonth() === new Date().getMonth() &&
              month().getFullYear() === new Date().getFullYear()
            }
            onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
          >
            Today
          </button>
        </div>
        <div class="calendar-options">
          <button
            class="primary small"
            onClick={() =>
              snapshot()?.agents.length ? setEditing(null) : notify('Create an agent first.')
            }
          >
            New routine
          </button>
          <select
            aria-label="Filter routines by agent"
            value={agent()}
            onChange={(e) => setAgent(e.currentTarget.value)}
          >
            <option value="">All agents</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
          <div class="segment">
            <For each={['Calendar', 'List']}>
              {(v) => (
                <button classList={{ active: view() === v }} onClick={() => setView(v)}>
                  {v}
                </button>
              )}
            </For>
          </div>
        </div>
      </div>
      <Show when={!routines().length && view() === 'Calendar'}>
        <div class="schedule-intro">
          <h1>
            <span>Set it once.</span>
            <br />
            Wake up to it <em>done.</em>
          </h1>
          <p>
            Your agents keep their own schedule.
            <br />
            Each run leaves a note.
          </p>
          <button
            class="primary"
            onClick={() =>
              snapshot()?.agents.length ? setEditing(null) : notify('Create an agent first.')
            }
          >
            Create Routine
          </button>
        </div>
      </Show>
      <Show when={view() === 'Calendar'}>
        <div class="calendar">
          <div class="calendar-weekdays">
            <For each={['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']}>
              {(day) => <span>{day}</span>}
            </For>
          </div>
          <div class="calendar-grid">
            <For each={cells()}>
              {(date) => (
                <div
                  classList={{
                    'outside-month': date.getMonth() !== month().getMonth(),
                    today: date.toDateString() === new Date().toDateString(),
                  }}
                >
                  <span class="day-number">{date.getDate()}</span>
                  <For
                    each={routines()
                      .filter((r) => new Date(r.nextRun).toDateString() === date.toDateString())
                      .slice(0, 3)}
                  >
                    {(r) => (
                      <button classList={{ paused: !r.enabled }} onClick={() => setEditing(r)}>
                        <i />
                        {r.time}
                        <strong>{r.name}</strong>
                      </button>
                    )}
                  </For>
                </div>
              )}
            </For>
          </div>
        </div>
      </Show>
      <div class="section-heading space">
        <h2>Your routines</h2>
        <Badge>{routines().length} total</Badge>
      </div>
      <Show
        when={routines().length}
        fallback={
          <Empty
            icon="calendar"
            title="Make a little routine"
            description="Morning research, weekly planning, a thoughtful check-in. Give recurring work a home."
          >
            <button
              class="subtle"
              onClick={() =>
                snapshot()?.agents.length ? setEditing(null) : notify('Create an agent first.')
              }
            >
              Create your first routine
              <Icon name="plus" size="var(--size-14px)" />
            </button>
          </Empty>
        }
      >
        <div class="record-list routine-list">
          <For each={routines()}>
            {(r) => {
              const a = () => snapshot()?.agents.find((a) => a.id === r.agentId);
              return (
                <div>
                  <Avatar hue={a()?.hue} shape={a()?.shape} size="var(--size-35px)" />
                  <button class="record-title" onClick={() => setEditing(r)}>
                    <strong>{r.name}</strong>
                    <small>{format(r)}</small>
                  </button>
                  <Badge tone={r.enabled ? 'green' : ''}>
                    {r.enabled ? 'Scheduled' : 'Paused'}
                  </Badge>
                  <IconButton
                    icon="play"
                    label={`Run ${r.name} now`}
                    onClick={async () => {
                      if (await act('routine.run', { id: r.id, requestId: crypto.randomUUID() }))
                        notify('Routine added to the agent’s queue.');
                    }}
                  />
                  <Toggle
                    label={`Enable ${r.name}`}
                    value={r.enabled}
                    onChange={(enabled) => void act('routine.toggle', { id: r.id, enabled })}
                  />
                  <IconButton icon="edit" label={`Edit ${r.name}`} onClick={() => setEditing(r)} />
                  <IconButton
                    icon="trash"
                    label={`Delete ${r.name}`}
                    onClick={() => void act('routine.delete', { id: r.id })}
                  />
                </div>
              );
            }}
          </For>
        </div>
      </Show>
      <Show when={editing() !== undefined}>
        <RoutineForm routine={editing() || undefined} onClose={() => setEditing(undefined)} />
      </Show>
    </div>
  );
}
export function RoutineForm(props: { routine?: Routine; agentId?: string; onClose: () => void }) {
  const r = props.routine;
  const [name, setName] = createSignal(r?.name || '');
  const [agent, setAgent] = createSignal(
    r?.agentId || props.agentId || snapshot()?.agents[0]?.id || '',
  );
  const [prompt, setPrompt] = createSignal(r?.prompt || '');
  const [kind, setKind] = createSignal<Routine['kind']>(r?.kind || 'daily');
  const [time, setTime] = createSignal(r?.time || '09:00');
  const [cron, setCron] = createSignal(r?.cron || '0 9 * * 1-5');
  const [timezone, setTimezone] = createSignal(
    r?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const [date, setDate] = createSignal(
    new Date((r?.nextRun || Date.now() + 3600000) - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16),
  );
  const [busy, setBusy] = createSignal(false);
  return (
    <Modal
      title={r ? 'Edit routine' : 'A good thing, on repeat.'}
      description="A prompt, a teammate, and the right moment."
      onClose={props.onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const out = await act('routine.save', {
            id: r?.id,
            name: name(),
            agentId: agent(),
            prompt: prompt(),
            kind: kind(),
            time: time(),
            cron: cron(),
            timezone: timezone(),
            startAt: new Date(date()).getTime(),
            enabled: r?.enabled ?? true,
          });
          setBusy(false);
          if (out) props.onClose();
        }}
      >
        <Field label="Name">
          <input
            required
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
            placeholder="e.g. My morning brief"
          />
        </Field>
        <Field label="Teammate">
          <select value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label="What should they do?">
          <textarea
            required
            rows={3}
            value={prompt()}
            onInput={(e) => setPrompt(e.currentTarget.value)}
            placeholder="Review my priorities and suggest the three most useful things to focus on today…"
          />
        </Field>
        <div class="form-grid">
          <Field label="When to run">
            <select
              value={kind()}
              onChange={(e) => setKind(e.currentTarget.value as Routine['kind'])}
            >
              <For each={['once', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'cron']}>
                {(k) => (
                  <option value={k}>
                    {k === 'cron' ? 'Custom (cron)' : k[0].toUpperCase() + k.slice(1)}
                  </option>
                )}
              </For>
            </select>
          </Field>
          <Field label="Time">
            <input
              type="time"
              required
              value={time()}
              onInput={(e) => setTime(e.currentTarget.value)}
            />
          </Field>
        </div>
        <Show when={['once', 'weekly', 'monthly', 'yearly'].includes(kind())}>
          <Field
            label={
              kind() === 'once'
                ? 'Run at (your local time)'
                : 'Reference date (sets weekday / day of month)'
            }
          >
            <input
              type="datetime-local"
              required
              value={date()}
              onInput={(e) => setDate(e.currentTarget.value)}
            />
          </Field>
        </Show>
        <Show when={kind() === 'cron'}>
          <Field label="Cron expression">
            <input required value={cron()} onInput={(e) => setCron(e.currentTarget.value)} />
          </Field>
        </Show>
        <Field label="Timezone">
          <input
            required
            value={timezone()}
            onInput={(e) => setTimezone(e.currentTarget.value)}
            placeholder="Asia/Kolkata"
          />
        </Field>
        <div class="notice">
          <Icon name="monitor" size="var(--size-15px)" />
          This computer and the AgentDesk server must be running. Missed recurring runs are
          collapsed into one.
        </div>
        <footer class="modal-footer">
          <button class="subtle" type="button" onClick={props.onClose}>
            Cancel
          </button>
          <button class="primary" disabled={busy()}>
            {busy() ? 'Saving…' : r ? 'Save changes' : 'Create routine'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
