import { t as tr } from '../i18n';
import { createSignal, For, Show } from 'solid-js';
import { command, snapshot, setSnapshot } from '../api';
import type { Snapshot } from '../../shared/types';
import { readSurface, type SurfacePreferences as Preferences } from '../../shared/surfaces';
import { surfaceEvents } from '../surface-feed';
import Avatar from './Avatar';
export default function SurfacePreferences(props: { island: boolean }) {
  const key = () => (props.island ? 'islandPreferences' : 'dockPreferences');
  const [draft, setDraft] = createSignal(readSurface(snapshot()?.settings[key()]));
  const [saved, setSaved] = createSignal(false);
  const [busy, setBusy] = createSignal(false),
    [error, setError] = createSignal('');
  const change = (value: Partial<Preferences>) => setDraft({ ...draft(), ...value });
  const agents = () =>
    (snapshot()?.agents || [])
      .filter(
        (a) =>
          !a.hidden &&
          (!draft().excluded.includes(a.id) ||
            (draft().unread && a.unread) ||
            (!props.island &&
              draft().finished &&
              surfaceEvents().some((e) => e.agentId === a.id && e.kind === 'finished'))),
      )
      .slice(0, props.island && !draft().multi ? 1 : undefined);
  return (
    <form
      class="surface-preferences form-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        setSaved(false);
        try {
          await command('settings.update', { [key()]: draft() });
          setSnapshot(await command<Snapshot>('workspace.snapshot'));
          setSaved(true);
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>{props.island ? tr('ma84bc859f8e3') : tr('m143ef7a6989f')}</h3>
      <p>{tr('m4432e85ad167')}</p>
      <span class="soon-reason">{tr('soonNativeShell')}</span>
      <button type="button" disabled title={tr('m23ed8bfe90a3')}>
        {tr('mb16e00133a46')}
      </button>
      <fieldset disabled={busy()}>
        <For
          each={
            props.island
              ? (['show', 'multi'] as const)
              : (['show', 'autoHide', 'edgeStrip', 'finished', 'unread'] as const)
          }
        >
          {(field) => (
            <label>
              <input
                type="checkbox"
                checked={draft()[field]}
                onChange={(e) => change({ [field]: e.currentTarget.checked })}
              />
              {
                {
                  show: 'Show surface',
                  multi: 'Multi-agent mode',
                  autoHide: 'Hide when not in use (pointer reveals)',
                  edgeStrip: 'Keep a thin question signal at the edge',
                  finished: 'Show finished work for 30 seconds',
                  unread: 'Show new messages from undocked agents',
                }[field]
              }
            </label>
          )}
        </For>
        <label>
          {tr('m6d031af10da7')}
          <select
            value={draft().position}
            onChange={(e) => change({ position: e.currentTarget.value as Preferences['position'] })}
          >
            <option value="app">{tr('m7069679c7218')}</option>
            <option value="overlay" disabled>
              {tr('m2082d622f404')}
            </option>
          </select>
        </label>
        <label>
          {tr('m6df0febff622')}
          <select
            value={draft().display}
            onChange={(e) => change({ display: e.currentTarget.value as Preferences['display'] })}
          >
            <option value="app">{tr('maaa4e6df071c')}</option>
            <option value="primary" disabled>
              {tr('mbd23e0e025f1')}
            </option>
          </select>
        </label>
        <label>
          {tr('mf86dc0d9b56c')}
          <select
            value={draft().edge}
            onChange={(e) => change({ edge: e.currentTarget.value as Preferences['edge'] })}
          >
            <option value="left">{tr('m58eb9032e3bb')}</option>
            <option value="right">{tr('m883361d5d682')}</option>
          </select>
        </label>
        <label>
          {tr('m2edbc01b02ac')}
          {draft().size}
          <input
            type="range"
            min="24"
            max="64"
            value={draft().size}
            onInput={(e) => change({ size: +e.currentTarget.value })}
          />
        </label>
        <Show when={props.island}>
          <label>
            {tr('mad3e37cb8b61')}
            {Math.round(draft().opacity * 100)}%
            <input
              type="range"
              min="0.2"
              max="1"
              step="0.05"
              value={draft().opacity}
              onInput={(e) => change({ opacity: +e.currentTarget.value })}
            />
          </label>
        </Show>
        <For each={snapshot()?.agents}>
          {(a) => (
            <label>
              <input
                type="checkbox"
                checked={!draft().excluded.includes(a.id)}
                onChange={(e) =>
                  change({
                    excluded: e.currentTarget.checked
                      ? draft().excluded.filter((id) => id !== a.id)
                      : [...draft().excluded, a.id],
                  })
                }
              />
              {a.name}
            </label>
          )}
        </For>
        <div
          class="surface-preview"
          classList={{
            'surface-autohide': draft().autoHide,
            'surface-edge-strip': draft().edgeStrip,
            'surface-question':
              draft().edgeStrip && surfaceEvents().some((e) => e.kind === 'question'),
          }}
          data-edge={draft().edge}
          style={{
            opacity: draft().opacity,
            'flex-direction': draft().edge === 'left' ? 'row-reverse' : 'row',
            visibility: draft().show ? 'visible' : 'hidden',
          }}
          aria-label={tr('m21a0729b9f15')}
        >
          <For each={agents()}>
            {(a) => (
              <span title={a.name}>
                <Avatar id={a.id} hue={a.hue} shape={a.shape} size={`${draft().size}px`} />
                <small>
                  {surfaceEvents()
                    .filter(
                      (e) => e.agentId === a.id && (draft().finished || e.kind !== 'finished'),
                    )
                    .map((e) => e.kind)
                    .join(' · ')}
                </small>
              </span>
            )}
          </For>
        </div>
        <button>{tr('m972e71748591')}</button>
        <Show when={saved()}>
          <span role="status">{tr('c3Saved')}</span>
        </Show>
      </fieldset>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
    </form>
  );
}
