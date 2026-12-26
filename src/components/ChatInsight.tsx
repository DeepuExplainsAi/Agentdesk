import {
  createResource,
  createSignal,
  createEffect,
  createMemo,
  onCleanup,
  For,
  Show,
} from 'solid-js';
import { command } from '../api';
import { pollingEnabled } from '../net-log';
import { t } from '../i18n';
import type { SideQuestion } from '../../shared/side-question';
import { Field } from './UI';

/** Bounded, tool-free answers stored separately from conversation messages. */
export default function ChatInsight(props: {
  agentId: string;
  conversationId: string;
  overview?: boolean;
}) {
  const scope = createMemo(
    () => `${props.agentId}:${props.conversationId}:${props.overview ? 'overview' : 'question'}`,
  );
  const scopeToken = createMemo(() => ({ key: scope() }));
  let disposed = false;
  const [text, setText] = createSignal('');
  const [pending, setPending] = createSignal(false);
  const [error, setError] = createSignal('');
  const [loadError, setLoadError] = createSignal(false);
  const [rows, { refetch }] = createResource(scopeToken, async () => {
    const startedScope = scopeToken();
    try {
      const rows = await command<SideQuestion[]>('agent.sideQuestions', {
        agentId: props.agentId,
        conversationId: props.conversationId,
      });
      if (!disposed && scopeToken() === startedScope) setLoadError(false);
      return rows;
    } catch {
      if (!disposed && scopeToken() === startedScope) setLoadError(true);
      return [];
    }
  });
  createEffect(() => {
    scopeToken();
    setText('');
    setError('');
    setLoadError(false);
    setPending(false);
  });
  const visible = () =>
    (rows() || []).filter(
      (row) =>
        row.agentId === props.agentId &&
        row.conversationId === props.conversationId &&
        row.kind === (props.overview ? 'overview' : 'question'),
    );
  const timer = setInterval(() => {
    if (pollingEnabled() && visible().some((row) => row.status === 'running')) void refetch();
  }, 2000);
  onCleanup(() => {
    disposed = true;
    clearInterval(timer);
  });
  const ask = async () => {
    if (pending() || (!props.overview && !text().trim())) return;
    const startedScope = scopeToken();
    setPending(true);
    setError('');
    try {
      await command('agent.question', {
        agentId: props.agentId,
        conversationId: props.conversationId,
        kind: props.overview ? 'overview' : 'question',
        text: props.overview ? 'Give me the big picture of this chat.' : text(),
      });
      if (!disposed && scopeToken() === startedScope) {
        setText('');
        await refetch();
      }
    } catch (error) {
      if (!disposed && scopeToken() === startedScope) {
        setError(error instanceof Error ? error.message : t('r16SideFailed'));
        await refetch();
      }
    } finally {
      if (!disposed && scopeToken() === startedScope) setPending(false);
    }
  };
  return (
    <section class="chat-insight form-stack" aria-busy={pending()}>
      <h2>{t(props.overview ? 'r16BigPicture' : 'r16AskChat')}</h2>
      <p>{t('mf2b3a6c1df44')}</p>
      <Show when={loadError() || error()}>
        <p role="alert">{error() || t('r16SideFailed')}</p>
      </Show>
      <form
        class="form-stack"
        onSubmit={(event) => {
          event.preventDefault();
          void ask();
        }}
      >
        <Show when={!props.overview}>
          <Field label={t('r16ChatQuestion')}>
            <textarea
              required
              maxLength={32000}
              value={text()}
              onInput={(event) => setText(event.currentTarget.value)}
            />
          </Field>
        </Show>
        <button disabled={pending() || (!props.overview && !text().trim())}>
          {pending()
            ? t('r16SideWorking')
            : t(props.overview ? 'r16RefreshOverview' : 'm78cae1ca0727')}
        </button>
      </form>
      <Show when={loadError()}>
        <button onClick={() => void refetch()}>{t('mf4123fbad150')}</button>
      </Show>
      <Show when={!rows.loading && !loadError() && !visible().length}>
        <p>{t('r16SideEmpty')}</p>
      </Show>
      <div class="side-answer-history" aria-live="polite">
        <For each={visible().slice().reverse()}>
          {(row) => (
            <article class="side-answer">
              <strong>{row.text}</strong>
              <p>
                {new Date(row.createdAt).toLocaleString()} ·{' '}
                {row.status === 'running'
                  ? t('r16SideWorking')
                  : row.status === 'error'
                    ? t('r16SideFailed')
                    : t('r16SideComplete')}
              </p>
              <p class="message-text">{row.result}</p>
            </article>
          )}
        </For>
      </div>
    </section>
  );
}
