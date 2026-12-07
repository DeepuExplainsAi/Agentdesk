import { createMemo, createSignal, For, Show } from 'solid-js';
import { command, refresh, snapshot } from '../api';
import { t as tr, label as displayLabel } from '../i18n';
import { delegationResult } from '../../shared/delegation';
import { canAnswerQuestions } from './Questions';
import Avatar from './Avatar';

export default function Delegations(props: {
  agentId: string;
  conversationId: string;
  onAgent: (id: string) => void;
}) {
  const [busy, setBusy] = createSignal('');
  const [error, setError] = createSignal('');
  const groups = createMemo(() => {
    const state = snapshot();
    if (!state) return [];
    return state.deliveries
      .filter(
        (source) =>
          source.agentId === props.agentId &&
          source.conversationId === props.conversationId &&
          !source.summaryFor,
      )
      .flatMap((source) => {
        const peers = state.deliveries
          .filter(
            (child) =>
              child.parentDeliveryId === source.id && !child.summaryFor && !child.continuationOf,
          )
          .map((child) => {
            const peer = state.agents.find((agent) => agent.id === child.agentId);
            const result = delegationResult(state.deliveries, child);
            const last = state.messages
              .filter(
                (message) =>
                  message.deliveryId === (result?.id || child.id) && message.role === 'assistant',
              )
              .at(-1)?.text;
            return { child, peer, result, last };
          });
        if (!peers.length) return [];
        return [
          {
            source,
            peers,
            replied: peers.filter((peer) => peer.result?.status === 'complete').length,
            settled: peers.filter((peer) => peer.result).length,
          },
        ];
      });
  });
  async function resume(id: string) {
    if (busy()) return;
    setBusy(id);
    setError('');
    try {
      await command('delivery.resumeReplies', { id });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tr('r16AnswerFailed'));
    } finally {
      setBusy('');
    }
  }
  return (
    <section class="delegations" aria-label={tr('r16Delegation')}>
      <For each={groups()}>
        {(group) => (
          <article class="delegation-card" data-delegation-id={group.source.id}>
            <h3>{tr('r16Messaged', { count: group.peers.length })}</h3>
            <p role="status">
              {tr(group.settled === group.peers.length ? 'r16RepliesReady' : 'r16WaitingReplies', {
                done: group.replied,
                total: group.peers.length,
              })}
            </p>
            <ul>
              <For each={group.peers}>
                {(row) => (
                  <li>
                    <button
                      disabled={!row.peer}
                      onClick={() => row.peer && props.onAgent(row.peer.id)}
                    >
                      <Avatar
                        id={row.peer?.id || row.child.agentId}
                        hue={row.peer?.hue}
                        eyes={row.peer?.avatarEyes}
                        finish={row.peer?.avatarStyle}
                        shape={row.peer?.shape}
                        size="var(--size-24px)"
                      />
                      <strong>{row.peer?.name || tr('r16UnavailablePeer')}</strong>
                    </button>
                    <span>
                      {row.result
                        ? row.result.status === 'complete'
                          ? tr('r16Replied')
                          : displayLabel(row.result.status)
                        : tr('r16PeerWorking')}
                    </span>
                    <p>
                      {row.peer
                        ? row.last?.slice(-400) || tr('r16NoReplyYet')
                        : tr('r16UnavailablePeer')}
                    </p>
                  </li>
                )}
              </For>
            </ul>
            <Show when={group.source.repliesPaused || group.source.replyError}>
              <p role="alert">{group.source.replyError || tr('r16RepliesPaused')}</p>
              <button
                disabled={!!busy() || !canAnswerQuestions(props.agentId)}
                onClick={() => void resume(group.source.id)}
              >
                {tr('r16ResumeReplies')}
              </button>
            </Show>
          </article>
        )}
      </For>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
    </section>
  );
}
