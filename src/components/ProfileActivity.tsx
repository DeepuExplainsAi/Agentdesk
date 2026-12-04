import { Ownership } from './Account';
import { Modal } from './UI';
import { For, Show, createSignal } from 'solid-js';
import { snapshot, notify } from '../api';
import Avatar from './Avatar';
/** Local records only: unknown usage is never presented as a measured zero. */
export default function ProfileActivity() {
  const [invites, setInvites] = createSignal(false);
  const days = () =>
    Array.from({ length: 364 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - 363 + i);
      const end = new Date(d);
      end.setDate(end.getDate() + 1);
      return {
        date: d,
        count:
          snapshot()?.messages.filter(
            (m) => m.createdAt >= d.getTime() && m.createdAt < end.getTime(),
          ).length || 0,
      };
    });
  const active = () => days().filter((d) => d.count > 0).length;
  const ranked = () =>
    [...(snapshot()?.agents || [])]
      .map((a) => ({
        ...a,
        count: snapshot()?.messages.filter((m) => m.agentId === a.id).length || 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
  return (
    <div class="profile-activity">
      <div class="profile-stats">
        <For
          each={[
            [
              'Tokens',
              String(
                snapshot()?.deliveries.reduce(
                  (n, d) => n + (d.usage?.promptTokens || 0) + (d.usage?.completionTokens || 0),
                  0,
                ) || 0,
              ),
              'Reported tokens only; unreported usage excluded',
            ],
            ['Peak day', String(Math.max(0, ...days().map((d) => d.count))), 'Messages in a day'],
            ['Messages', String(snapshot()?.messages.length || 0), 'Stored locally'],
            ['Active days', String(active()), 'Past 364 days'],
            ['Account activity', 'Local', 'Authenticated local account'],
          ]}
        >
          {([label, value, hint]) => (
            <section>
              <small>{label}</small>
              <strong>{value}</strong>
              <small>{hint}</small>
            </section>
          )}
        </For>
      </div>
      <h3>Activity on this computer</h3>
      <p>{active()} active days in the past 364 days · Local message records only</p>
      <div
        class="profile-heatmap"
        role="img"
        aria-label="Local message activity over the past 364 days"
      >
        <For each={days()}>
          {(d) => (
            <span
              title={`${d.date.toLocaleDateString()}: ${d.count} messages`}
              style={{
                '--activity-strength': d.count ? Math.min(1, 0.3 + d.count / 12) : 0,
                background: 'var(--activity-background)',
              }}
            />
          )}
        </For>
      </div>
      <div class="profile-insights">
        <section>
          <h3>Insights</h3>
          <div class="profile-stat-list">
            <For each={['Most used provider', 'Top model', 'Estimated cost']}>
              {(name) => (
                <div>
                  <span>{name}</span>
                  <small>
                    {name === 'Estimated cost'
                      ? snapshot()?.deliveries.some((d) => d.usage?.cost !== undefined)
                        ? '$' +
                          snapshot()!
                            .deliveries.reduce((n, d) => n + (d.usage?.cost || 0), 0)
                            .toFixed(6)
                        : 'Not reported'
                      : name === 'Most used provider'
                        ? snapshot()
                            ?.providers.map((p) => ({
                              name: p.name,
                              n: snapshot()!.deliveries.filter((d) => d.provider === p.id).length,
                            }))
                            .sort((a, b) => b.n - a.n)[0]?.name || 'No deliveries'
                        : [
                            ...(snapshot()
                              ?.deliveries.filter((d) => d.model)
                              .reduce((m, d) => {
                                m.set(d.model!, 1 + (m.get(d.model!) || 0));
                                return m;
                              }, new Map<string, number>())
                              ?.entries() || []),
                          ].sort((a, b) => b[1] - a[1])[0]?.[0] || 'No deliveries'}
                  </small>
                </div>
              )}
            </For>
          </div>
        </section>
        <section>
          <h3>Most active teammates</h3>
          <div class="profile-stat-list">
            <For each={ranked()} fallback={<p>No agents yet.</p>}>
              {(a) => (
                <div>
                  <Avatar hue={a.hue} shape={a.shape} size="var(--size-22px)" />
                  <span>{a.name}</span>
                  <small>{a.count} messages</small>
                </div>
              )}
            </For>
          </div>
        </section>
      </div>
      <button class="subtle" onClick={() => setInvites(true)}>
        Manage local invitations
      </button>
      <Show when={invites()}>
        <Modal title="Local invitations" onClose={() => setInvites(false)}>
          <Ownership />
        </Modal>
      </Show>
    </div>
  );
}
