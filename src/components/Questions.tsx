import { createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import type { AgentQuestion } from '../../shared/types';
import { command, identity, refresh } from '../api';
import { draftKey } from '../question-drafts';
import { t as tr } from '../i18n';

export function canAnswerQuestions(agentId: string) {
  const actor = identity();
  if (!actor || actor.role === 'read-only') return false;
  if (actor.role === 'owner') return true;
  const level =
    actor.agentAccess?.[agentId] ??
    (actor.role === 'admin' ? 'manage' : actor.agentIds.includes(agentId) ? 'chat' : 'none');
  return level === 'chat' || level === 'manage';
}

export default function Questions(props: { questions: AgentQuestion[]; agentName: string }) {
  const [now, setNow] = createSignal(Date.now());
  const current = () => {
    const pending = props.questions
      .filter((question) => question.status === 'pending')
      .sort((a, b) => a.createdAt - b.createdAt);
    return pending[0] ?? [...props.questions].sort((a, b) => b.createdAt - a.createdAt)[0];
  };
  onMount(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    onCleanup(() => clearInterval(timer));
  });
  return (
    <section class="question-list" aria-label={tr('r16Questions')}>
      <Show when={!props.questions.length}>
        <p>{tr('r16NoQuestions')}</p>
      </Show>
      {/* One card owns the space above the composer: the oldest pending question, or the most recent
          one when nothing is pending. Answering shows the next; the count shows how many remain. */}
      <For each={current() ? [current()!.id] : []}>
        {(id) => (
          <QuestionCard
            question={props.questions.find((question) => question.id === id)!}
            agentName={props.agentName}
            pending={props.questions.filter((question) => question.status === 'pending').length}
            now={now()}
          />
        )}
      </For>
    </section>
  );
}
// A draft typed into the card is kept per question, per signed-in user, for this tab.
function readDraft(userId: string, id: string) {
  if (!userId) return '';
  try {
    return sessionStorage.getItem(draftKey(userId, id)) ?? '';
  } catch {
    return '';
  }
}
function writeDraft(userId: string, id: string, value: string) {
  if (!userId) return;
  try {
    if (value) sessionStorage.setItem(draftKey(userId, id), value);
    else sessionStorage.removeItem(draftKey(userId, id));
  } catch {}
}

function QuestionCard(props: {
  question: AgentQuestion;
  agentName: string;
  pending: number;
  now: number;
}) {
  const [option, setOption] = createSignal<number>();
  const [text, setText] = createSignal(readDraft(identity()?.id ?? '', props.question.id));
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');
  const readonly = () => !canAnswerQuestions(props.question.agentId);
  const answer = async (skip = false) => {
    if (busy() || readonly()) return;
    setBusy(true);
    setError('');
    try {
      await command('question.answer', {
        id: props.question.id,
        ...(skip
          ? { skip: true }
          : option() !== undefined
            ? { option: option() }
            : { text: text() }),
      });
      writeDraft(identity()?.id ?? '', props.question.id, '');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tr('r16AnswerFailed'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <article class="question-card" data-question-id={props.question.id}>
      <header class="question-head">
        <h3>{tr('r16NeedsAgent', { name: props.agentName })}</h3>
        <span class="question-count">
          {tr('r16Questions')} {props.pending}
        </span>
      </header>
      <Show
        when={props.question.status === 'pending'}
        fallback={
          <>
            <p>{props.question.text}</p>
            <p class="question-resolution">
              {props.question.status === 'skipped'
                ? tr('r16Skipped')
                : tr('r16Answered', { answer: props.question.answer || '' })}
            </p>
          </>
        }
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void answer();
          }}
        >
          <fieldset disabled={busy() || readonly()}>
            <legend>{tr('r16ChooseAnswer')}</legend>
            <div class="question-options">
              <p>{props.question.text}</p>
              <p role="status">
                {tr('r16Waiting', {
                  seconds: Math.max(0, Math.floor((props.now - props.question.createdAt) / 1000)),
                })}
              </p>
              <For each={props.question.options}>
                {(row, index) => (
                  <label class="question-option">
                    <input
                      type="radio"
                      name={props.question.id}
                      value={index()}
                      checked={option() === index()}
                      onChange={() => {
                        setOption(index());
                        setText('');
                      }}
                    />
                    <span>
                      <strong>
                        {String.fromCharCode(65 + index())}. {row.label}
                      </strong>
                      <small>{row.hint}</small>
                    </span>
                  </label>
                )}
              </For>
              <label>
                {tr('r16SomethingElse')}
                <input
                  type="text"
                  maxlength={12000}
                  value={text()}
                  onInput={(event) => {
                    setText(event.currentTarget.value);
                    writeDraft(identity()?.id ?? '', props.question.id, event.currentTarget.value);
                    setOption(undefined);
                  }}
                />
              </label>
              <small>{tr('r16QuestionKeys')}</small>
              <Show when={error()}>
                <p role="alert">{error()}</p>
              </Show>
            </div>
          </fieldset>
          <div class="question-actions">
            <button type="button" disabled={busy() || readonly()} onClick={() => void answer(true)}>
              {tr('r16Skip')}
            </button>
            <button
              type="submit"
              class="primary"
              disabled={busy() || readonly() || (option() === undefined && !text().trim())}
            >
              {busy() ? tr('r16Saving') : tr('r16Done')}
            </button>
          </div>
        </form>
      </Show>
    </article>
  );
}
