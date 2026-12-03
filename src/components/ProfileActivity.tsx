import { For } from 'solid-js';
import { snapshot, notify } from '../api';
import Avatar from './Avatar';
/** Local records only: unknown usage is never presented as a measured zero. */
export default function ProfileActivity() {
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
            ['Tokens', 'Unavailable', 'Token metering coming soon'],
            ['Peak day', String(Math.max(0, ...days().map((d) => d.count))), 'Messages in a day'],
            ['Messages', String(snapshot()?.messages.length || 0), 'Stored locally'],
            ['Active days', String(active()), 'Past 364 days'],
            ['Account activity', 'Coming soon', 'No cloud account connected'],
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
                  <small>Unavailable · Coming soon</small>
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
      <button
        class="subtle"
        onClick={() => notify('Coming soon · Public profile sharing. No link was created.')}
      >
        Share profile · Coming soon
      </button>
    </div>
  );
}
