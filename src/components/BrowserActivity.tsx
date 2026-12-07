import { createEffect, createMemo, createSignal, on, Show } from 'solid-js';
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
    [busy, setBusy] = createSignal(false);
  const current = createMemo(() => {
    const tabs = snapshot()?.browserTabs.filter((tab) => tab.agentId === props.agentId) || [];
    return (tabs.find((tab) => tab.focused) || tabs[0])?.id;
  });
  let generation = 0;
  createEffect(
    on(current, () => {
      generation++;
      setImage('');
      setError('');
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
      if (gen === generation) setImage('data:image/jpeg;base64,' + result.image);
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
        <Show when={error()}>
          <p role="alert">{error()}</p>
        </Show>
      </section>
    </Show>
  );
}
