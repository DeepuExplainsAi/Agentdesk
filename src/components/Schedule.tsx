import { label as displayLabel } from '../i18n';
import { t as tr } from '../i18n';
import { createSignal, For, Show } from 'solid-js';
import type { Routine } from '../../shared/types';
import { snapshot, act, notify } from '../api';
import Avatar from './Avatar';
import Icon from './Icon';
import { IconButton, Toggle, Badge, Modal, Field, Empty } from './UI';
const format = (r: Routine) =>
  r.kind === 'cron'
    ? `${r.cron} · ${r.timezone}`
    : `${r.kind[0].toUpperCase() + r.kind.slice(1)} · ${r.time} · ${r.timezone}`;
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
          <div class="eyebrow">{tr('mfb6e4bc47f59')}</div>
          <h1>{tr('mabd7e652880f')}</h1>
          <p>{tr('meac07f1493e4')}</p>
        </div>
      </div>
      <div class="schedule-stats">
        <div>
          <span class="stat-icon">
            <Icon name="calendar" size="var(--size-18px)" />
          </span>
          <span>
            <strong>{routines().length}</strong>
            <small>{tr('me77eda4d6913')}</small>
          </span>
        </div>
        <div>
          <span class="stat-icon mint">
            <Icon name="zap" size="var(--size-18px)" />
          </span>
          <span>
            <strong>{routines().filter((r) => r.enabled).length}</strong>
            <small>{tr('m178c53984935')}</small>
          </span>
        </div>
        <div>
          <span class="stat-icon amber">
            <Icon name="clock" size="var(--size-18px)" />
          </span>
          <span>
            <strong>{routines().filter((r) => r.lastRun).length}</strong>
            <small>{tr('m480ac32c81fb')}</small>
          </span>
        </div>
      </div>
      <div class="calendar-toolbar">
        <div class="calendar-month">
          <h2>{month().toLocaleDateString([], { month: 'long', year: 'numeric' })}</h2>
          <IconButton
            icon="back"
            label={tr('m6a2769502a5d')}
            onClick={() => setMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
          />
          <IconButton
            icon="arrow"
            label={tr('m74e53211fef4')}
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
            {tr('m2b065c7c9ce4')}
          </button>
        </div>
        <div class="calendar-options">
          <select
            aria-label={tr('md6b17f7473f5')}
            disabled={!snapshot()?.agents.length}
            title={!snapshot()?.agents.length ? tr('mbcdc1892bdd9') : undefined}
            value={agent()}
            onChange={(e) => setAgent(e.currentTarget.value)}
          >
            <option value="">{tr('m54c32d3e2cfa')}</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
          <div class="segment">
            <For each={['Calendar', 'List']}>
              {(v) => (
                <button classList={{ active: view() === v }} onClick={() => setView(v)}>
                  {displayLabel(v)}
                </button>
              )}
            </For>
          </div>
          {/* The page heading is hidden on this surface (refinements.css, Round 3), so the create
            control lives in the visible toolbar. Batch 24n B2: the empty calendar offers its own
            create control, so this one waits for it. */}
          <Show when={!(view() === 'Calendar' && !routines().length)}>
            <button
              class="primary"
              onClick={() =>
                snapshot()?.agents.length ? setEditing(null) : notify(tr('m0025217c725a'))
              }
            >
              <Icon name="plus" size="var(--size-15px)" />
              {tr('md5e520f554b1')}
            </button>
          </Show>
        </div>
      </div>
      <Show when={!routines().length && view() === 'Calendar'}>
        <div class="schedule-intro">
          <h1>
            <span>{tr('m688209a7f6bd')}</span>
            <br />
            {tr('m8259937119af')}
            <em>{tr('mc45d306afebe')}</em>
          </h1>
          <p>
            {tr('m9cde50085d8d')}
            <br />
            {tr('mc9561352e852')}
          </p>
          <button
            class="primary"
            onClick={() =>
              snapshot()?.agents.length ? setEditing(null) : notify(tr('mbcdc1892bdd9'))
            }
          >
            {tr('ma53c154c1e16')}
          </button>
        </div>
      </Show>
      {/* Batch 24h: the month grid shows once a routine exists; the empty state takes its row instead. */}
      <Show when={view() === 'Calendar' && routines().length}>
        <div class="calendar">
          <div class="calendar-weekdays">
            <For each={['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']}>
              {(day) => <span>{displayLabel(day)}</span>}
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
      {/* Batch 25 E6: in Calendar view with no routine, the create intro is the one empty surface. */}
      <Show when={routines().length || view() !== 'Calendar'}>
        <div class="section-heading space">
          <h2>{tr('ma880bf1b87de')}</h2>
          <Badge>
            {routines().length}
            {tr('m88c4fa961179')}
          </Badge>
        </div>
        <Show
          when={routines().length}
          fallback={
            <Empty icon="calendar" title={tr('m7a10c6f92006')} description={tr('m27130fe359ba')}>
              <button
                class="subtle"
                onClick={() =>
                  snapshot()?.agents.length ? setEditing(null) : notify(tr('mbcdc1892bdd9'))
                }
              >
                {tr('m2a57eb687471')}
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
                    <Avatar
                      id={a()?.id}
                      eyes={a()?.avatarEyes}
                      finish={a()?.avatarStyle}
                      hue={a()?.hue}
                      shape={a()?.shape}
                      size="var(--size-35px)"
                    />
                    <button class="record-title" onClick={() => setEditing(r)}>
                      <strong>{r.name}</strong>
                      <small>{format(r)}</small>
                    </button>
                    <Badge tone={r.enabled ? 'green' : ''}>
                      {r.enabled ? tr('m4724f344c1c0') : tr('me159b06187d3')}
                    </Badge>
                    <IconButton
                      icon="play"
                      label={tr('m1920a18461a6', { v0: r.name })}
                      onClick={async () => {
                        if (await act('routine.run', { id: r.id, requestId: crypto.randomUUID() }))
                          notify(tr('mc597a8a6950a'));
                      }}
                    />
                    <Toggle
                      label={tr('mc92843ec192c', { v0: r.name })}
                      value={r.enabled}
                      onChange={(enabled) => void act('routine.toggle', { id: r.id, enabled })}
                    />
                    <IconButton
                      icon="edit"
                      label={tr('meab6cca5fe7d', { v0: r.name })}
                      onClick={() => setEditing(r)}
                    />
                    <IconButton
                      icon="trash"
                      label={tr('m3468c78743f0', { v0: r.name })}
                      onClick={() => void act('routine.delete', { id: r.id })}
                    />
                  </div>
                );
              }}
            </For>
          </div>
        </Show>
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
      title={r ? tr('m801e2738261a') : tr('m40a13d598861')}
      description={tr('m7749b55ca0dc')}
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
        <Field label={tr('mdcd1d5223f73')}>
          <input
            required
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
            placeholder={tr('mcc5af8c5da09')}
          />
        </Field>
        <Field label={tr('mab52c2138881')}>
          <select value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label={tr('m199f041e49f9')}>
          <textarea
            required
            rows={3}
            value={prompt()}
            onInput={(e) => setPrompt(e.currentTarget.value)}
            placeholder={tr('m4a88d6e0358b')}
          />
        </Field>
        <div class="form-grid">
          <Field label={tr('m650e508b0eb1')}>
            <select
              value={kind()}
              onChange={(e) => setKind(e.currentTarget.value as Routine['kind'])}
            >
              <For each={['once', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'cron']}>
                {(k) => (
                  <option value={k}>
                    {k === 'cron' ? tr('m6dc53fd85ce2') : k[0].toUpperCase() + k.slice(1)}
                  </option>
                )}
              </For>
            </select>
          </Field>
          <Field label={tr('m33b93476cf59')}>
            <input
              type="time"
              required
              value={time()}
              onInput={(e) => setTime(e.currentTarget.value)}
            />
          </Field>
        </div>
        <Show when={['once', 'weekly', 'monthly', 'yearly'].includes(kind())}>
          <Field label={kind() === 'once' ? tr('m135783c8fd8c') : tr('m889eea27e5aa')}>
            <input
              type="datetime-local"
              required
              value={date()}
              onInput={(e) => setDate(e.currentTarget.value)}
            />
          </Field>
        </Show>
        <Show when={kind() === 'cron'}>
          <Field label={tr('m9e6e7de6b9d6')}>
            <input required value={cron()} onInput={(e) => setCron(e.currentTarget.value)} />
          </Field>
        </Show>
        <Field label={tr('m4ceca1d52ced')}>
          <input
            required
            value={timezone()}
            onInput={(e) => setTimezone(e.currentTarget.value)}
            placeholder={tr('m7091596ffa3d')}
          />
        </Field>
        <div class="notice">
          <Icon name="monitor" size="var(--size-15px)" />
          {tr('mcfe45fed6e71')}
        </div>
        <footer class="modal-footer">
          <button class="subtle" type="button" onClick={props.onClose}>
            {tr('m19766ed6ccb2')}
          </button>
          <button class="primary" disabled={busy()}>
            {busy() ? tr('m23e39291d613') : r ? tr('mdd0ae7a5cbcf') : tr('mf0fe07086169')}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
