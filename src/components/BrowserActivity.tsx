import { createEffect, createMemo, createSignal, on, onCleanup, Show } from 'solid-js';
import { command, snapshot } from '../api';
import { t as tr } from '../i18n';
export default function BrowserActivity(props: {
  agentId: string;
  agentName: string;
  open?: boolean;
  onOpen: () => void;
}) {
  const [hidden, setHidden] = createSignal(false);
  const identity = createMemo(() => props.agentId);
  createEffect(on(identity, () => setHidden(false)));
  const tabs = () => snapshot()?.browserTabs.filter((tab) => tab.agentId === props.agentId) || [];
  return (
    <Show when={tabs().length}>
      <section class="browser-activity">
        <Show when={!hidden()}>
          <span>{tr('r16BrowserPages', { name: props.agentName, count: tabs().length })}</span>
        </Show>
        <button
          disabled={props.open}
          aria-expanded={!!props.open}
          onClick={() => {
            setHidden(false);
            props.onOpen();
          }}
        >
          {tr('r16OpenPages')}
        </button>
        <Show when={!hidden()}>
          <button onClick={() => setHidden(true)}>{tr('r16HidePages')}</button>
        </Show>
      </section>
    </Show>
  );
}
export function BrowserThumbnail(props: { agentId: string; onOpen: () => void }) {
  const [image, setImage] = createSignal(''),
    [error, setError] = createSignal(''),
    [busy, setBusy] = createSignal(false),
    [note, setNote] = createSignal('');
  const current = createMemo(() => {
    const tabs = snapshot()?.browserTabs.filter((tab) => tab.agentId === props.agentId) || [];
    return (tabs.find((tab) => tab.focused) || tabs[0])?.id;
  });
  let generation = 0;
  let captures = 0;
  createEffect(
    on(current, () => {
      generation++;
      setImage('');
      setError('');
      setNote('');
      setBusy(false);
    }),
  );
  async function capture() {
    const id = current();
    if (!id || busy()) return;
    const gen = generation;
    setBusy(true);
    setError('');
    try {
      const result = await command('browser.view', { id });
      if (gen === generation) {
        const next = 'data:image/jpeg;base64,' + result.image;
        captures++;
        // An unchanged page gives byte-identical JPEG data, so nothing on screen would move.
        // Say so, with the time and the capture count, so each refresh shows a new result.
        setNote(
          image() === next
            ? [
                tr('m8d4f1a7c2e95'),
                new Date().toLocaleTimeString(),
                tr('m4b9e2d7a1c35', { n: captures }),
              ].join(' · ')
            : '',
        );
        setImage(next);
      }
    } catch (cause) {
      if (gen === generation) {
        setImage('');
        setError(cause instanceof Error ? cause.message : tr('r16AnswerFailed'));
      }
    } finally {
      if (gen === generation) setBusy(false);
    }
  }
  return (
    <Show when={current()}>
      <section class="browser-thumbnail">
        <button disabled={busy()} onClick={() => void capture()}>
          {tr('r16RefreshThumbnail')}
        </button>
        <Show when={image()}>
          <button onClick={props.onOpen} aria-label={tr('r16OpenPages')}>
            <img alt={tr('r16BrowserThumbnail')} src={image()} />
          </button>
        </Show>
        <Show when={note()}>
          <p role="status">{note()}</p>
        </Show>
        <Show when={error()}>
          <p role="alert">{error()}</p>
        </Show>
      </section>
    </Show>
  );
}

/** Uses the persisted recording start so reload does not reset the clock. */
export function RecordingClock(props: { startedAt?: number }) {
  const [now, setNow] = createSignal(Date.now());
  const timer = setInterval(() => setNow(Date.now()), 1000);
  onCleanup(() => clearInterval(timer));
  const elapsed = () =>
    props.startedAt === undefined
      ? undefined
      : Math.max(0, Math.floor((now() - props.startedAt) / 1000));
  const time = () =>
    elapsed() === undefined
      ? '—'
      : `${Math.floor(elapsed()! / 60)}:${String(elapsed()! % 60).padStart(2, '0')}`;
  return (
    <span class="recording-clock" role="timer" aria-label={tr('r16RecordingDuration')}>
      {tr('r16RecordingIndicator')} {time()}
    </span>
  );
}
