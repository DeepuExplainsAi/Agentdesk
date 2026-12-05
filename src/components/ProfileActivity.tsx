import { label as displayLabel } from '../i18n';
import { t as tr } from '../i18n';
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
            ['Account activity', displayLabel('Local'), 'Authenticated local account'],
          ]}
        >
          {([label, value, hint]) => (
            <section>
              <small>{displayLabel(label)}</small>
              <strong>{value}</strong>
              <small>{displayLabel(hint)}</small>
            </section>
          )}
        </For>
      </div>
      <h3>{tr('md06aef238a5b')}</h3>
      <p>
        {active()}
        {tr('m33e31a8cc47b')}
      </p>
      <div class="profile-heatmap" role="img" aria-label={tr('m9e47e729331c')}>
        <For each={days()}>
          {(d) => (
            <span
              title={tr('m3192e012308a', { v0: d.date.toLocaleDateString(), v1: d.count })}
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
          <h3>{tr('m2a932f90172e')}</h3>
          <div class="profile-stat-list">
            <For each={['Most used provider', 'Top model', 'Estimated cost']}>
              {(name) => (
                <div>
                  <span>{displayLabel(name)}</span>
                  <small>
                    {name === 'Estimated cost'
                      ? snapshot()?.deliveries.some((d) => d.usage?.cost !== undefined)
                        ? '$' +
                          snapshot()!
                            .deliveries.reduce((n, d) => n + (d.usage?.cost || 0), 0)
                            .toFixed(6)
                        : tr('madadface0166')
                      : name === 'Most used provider'
                        ? snapshot()
                            ?.providers.map((p) => ({
                              name: p.name,
                              n: snapshot()!.deliveries.filter((d) => d.provider === p.id).length,
                            }))
                            .sort((a, b) => b.n - a.n)[0]?.name || tr('mf60b0b160857')
                        : [
                            ...(snapshot()
                              ?.deliveries.filter((d) => d.model)
                              .reduce((m, d) => {
                                m.set(d.model!, 1 + (m.get(d.model!) || 0));
                                return m;
                              }, new Map<string, number>())
                              ?.entries() || []),
                          ].sort((a, b) => b[1] - a[1])[0]?.[0] || tr('mf60b0b160857')}
                  </small>
                </div>
              )}
            </For>
          </div>
        </section>
        <section>
          <h3>{tr('m9aae25abc9f7')}</h3>
          <div class="profile-stat-list">
            <For each={ranked()} fallback={<p>{tr('m8a33b2e7d85a')}</p>}>
              {(a) => (
                <div>
                  <Avatar
                    id={a.id}
                    eyes={a.avatarEyes}
                    finish={a.avatarStyle}
                    hue={a.hue}
                    shape={a.shape}
                    size="var(--size-22px)"
                  />
                  <span>{a.name}</span>
                  <small>
                    {a.count}
                    {tr('m6e2fd28d0ba1')}
                  </small>
                </div>
              )}
            </For>
          </div>
        </section>
      </div>
      <button class="subtle" onClick={() => setInvites(true)}>
        {tr('m48d1dc05e736')}
      </button>
      <Show when={invites()}>
        <Modal title={tr('m7a143fde8bff')} onClose={() => setInvites(false)}>
          <Ownership />
        </Modal>
      </Show>
    </div>
  );
}
