import {
  createSignal,
  createResource,
  createEffect,
  onMount,
  onCleanup,
  For,
  Show,
} from 'solid-js';
import { command, identity } from '../api';
import { t as tr } from '../i18n';
export default function TeamDepth() {
  const [peer, setPeer] = createSignal(''),
    [text, setText] = createSignal(''),
    [error, setError] = createSignal('');
  const [state, { refetch }] = createResource(
    () => ({ peerId: peer() }),
    (source) =>
      command('team.state', { peerId: source.peerId || undefined }).then((value) => ({
        ...value,
        peerId: source.peerId,
      })),
  );
  const refresh = () => {
    void Promise.resolve(refetch()).catch(() => {});
  };
  onMount(() => {
    refresh();
    const timer = setInterval(refresh, 3000);
    onCleanup(() => clearInterval(timer));
  });
  createEffect(() => {
    const rows = state()?.messages;
    if (
      peer() &&
      state()?.peerId === peer() &&
      rows?.length &&
      document.visibilityState === 'visible'
    )
      void command('team.read', { peerId: peer(), sequence: rows.at(-1).sequence }).catch(() => {});
  });
  let typingAt = 0;
  return (
    <section class="team-depth" aria-label={tr('r14DirectThreads')}>
      <h3>{tr('r14DirectThreads')}</h3>
      <label>
        {tr('r14Presenceonline')}
        <select
          onChange={(e) => {
            localStorage.setItem('agentdesk:presence', e.currentTarget.value);
            void command('team.heartbeat', { status: e.currentTarget.value }).then(refresh);
          }}
          value={localStorage.getItem('agentdesk:presence') || 'online'}
        >
          <option value="online">{tr('r14Presenceonline')}</option>
          <option value="busy">{tr('r14Presencebusy')}</option>
        </select>
      </label>
      <label>
        {tr('r14Member')}
        <select
          value={peer()}
          onChange={(e) => {
            setPeer(e.currentTarget.value);
            setText('');
          }}
        >
          <option value="">{tr('r14ChooseMember')}</option>
          <For each={state()?.members.filter((m: any) => m.id !== identity()?.id)}>
            {(m: any) => (
              <option value={m.id}>
                {m.name} · {tr('r14Presence' + m.status)}
              </option>
            )}
          </For>
        </select>
      </label>
      <div class="team-presence">
        <For each={state()?.members}>
          {(m: any) => (
            <span>
              {m.name} · {tr('r14Presence' + m.status)}
            </span>
          )}
        </For>
      </div>
      <Show when={peer() && state()?.peerId === peer()}>
        <div class="direct-thread" aria-live="polite">
          <For each={state()?.messages}>
            {(m: any) => (
              <article>
                <strong>{state()?.members.find((p: any) => p.id === m.from)?.name}</strong>
                <p>{m.text}</p>
                <small>
                  {(state()?.reads.find((r: any) => r.user === m.to)?.sequence || 0) >= m.sequence
                    ? tr('r14Read')
                    : tr('r14Sent')}
                </small>
              </article>
            )}
          </For>
          <Show when={state()?.typing.length}>
            <small>{tr('r14Typing')}</small>
          </Show>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await command('team.send', {
                peerId: peer(),
                text: text(),
                clientId: crypto.randomUUID(),
              });
              setText('');
              setError('');
              refresh();
            } catch {
              setError(tr('r14MessageFailed'));
            }
          }}
        >
          <label>
            {tr('r14DirectMessage')}
            <textarea
              required
              maxlength={12000}
              value={text()}
              onInput={(e) => {
                setText(e.currentTarget.value);
                if (Date.now() - typingAt > 2000) {
                  typingAt = Date.now();
                  void command('team.typing', { peerId: peer(), typing: true }).catch(() => {});
                }
              }}
            />
          </label>
          <button type="submit" disabled={identity()?.role === 'read-only'}>
            {tr('r14Send')}
          </button>
        </form>
      </Show>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
    </section>
  );
}
