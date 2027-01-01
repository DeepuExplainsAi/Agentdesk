import { For, Show } from 'solid-js';
import { snapshot } from '../api';
import { t } from '../i18n';
import Avatar from './Avatar';
import { Badge } from './UI';

/** Accessible in both the main shell and the settings dialog's focus scope. */
export default function PendingQuestionTabs(props: {
  onOpen: (agentId: string, conversationId: string) => void;
}) {
  const questions = () => (snapshot()?.questions || []).filter((q) => q.status === 'pending');
  const agents = () =>
    (snapshot()?.agents || []).filter(
      (a) => !a.hidden && questions().some((q) => q.agentId === a.id),
    );
  return (
    <>
      <div class="question-announcement" role="status" aria-live="polite" aria-atomic="true">
        <span>
          {agents()
            .map(
              (agent) =>
                `${agent.name}: ${t('r16Questions')} ${questions().filter((q) => q.agentId === agent.id).length}`,
            )
            .join('; ')}
        </span>
      </div>
      <Show when={agents().length}>
        <nav class="pending-question-tabs" aria-label={t('r16Questions')}>
          <For each={agents()}>
            {(agent) => {
              const pending = () =>
                questions()
                  .filter((q) => q.agentId === agent.id)
                  .sort((a, b) => a.createdAt - b.createdAt);
              return (
                <button
                  aria-label={`${agent.name}: ${t('r16Questions')} ${pending().length}`}
                  onClick={() => {
                    const first = pending()[0];
                    if (first) props.onOpen(agent.id, first.conversationId);
                  }}
                >
                  <Avatar
                    id={agent.id}
                    hue={agent.hue}
                    shape={agent.shape}
                    finish={agent.avatarStyle}
                    eyes={agent.avatarEyes}
                    size="var(--size-21px)"
                  />
                  <span class="pending-question-name">{agent.name}</span>
                  <Badge>
                    {t('r16Questions')} {pending().length}
                  </Badge>
                </button>
              );
            }}
          </For>
        </nav>
      </Show>
    </>
  );
}
