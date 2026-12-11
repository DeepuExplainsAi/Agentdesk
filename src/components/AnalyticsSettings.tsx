import { For, Show, createResource } from 'solid-js';
import { command, notify } from '../api';
import { t as tr } from '../i18n';

/** Anonymous usage numbers. The state comes from the server; nothing is shown as sent. */
export default function AnalyticsSettings() {
  const [status, { refetch }] = createResource(() => command('analytics.status'));
  const [record, { refetch: refetchRecord }] = createResource(() => command('analytics.record'));
  const set = async (optIn: boolean) => {
    try {
      await command('analytics.optIn', { optIn });
    } catch {
      notify(tr('r19AnalyticsFailed'));
    }
    void refetch();
    void refetchRecord();
  };
  return (
    <div class="settings-group" data-testid="analytics-settings">
      <div class="setting-row">
        <span>
          <strong>{tr('r19AnalyticsTitle')}</strong>
          <small>{status()?.optIn ? tr('r19AnalyticsOn') : tr('r19AnalyticsOff')}</small>
          <Show when={status()?.optIn}>
            <small>
              {tr('r19AnalyticsCount')} {status()?.productNumber ?? 0}
            </small>
          </Show>
          <Show when={status()?.transport === 'not configured'}>
            <small>{tr('r19AnalyticsNoTransport')}</small>
          </Show>
        </span>
        <label class="check-row">
          <input
            type="checkbox"
            checked={!!status()?.optIn}
            disabled={!status()}
            onChange={(e) => void set(e.currentTarget.checked)}
          />
          <span>{tr('r19AnalyticsToggle')}</span>
        </label>
      </div>
      <div class="setting-row" data-testid="analytics-record">
        <small>{tr('r24oAnalyticsInterval')}</small>
        <Show when={status()?.sent?.length} fallback={<small>{tr('r24oAnalyticsNone')}</small>}>
          <strong>{tr('r24oAnalyticsSentHeading')}</strong>
          <ul>
            <For each={record()?.sent}>
              {(r: any) => (
                <li>
                  {r.day} · {r.event} · {r.installId}
                </li>
              )}
            </For>
          </ul>
        </Show>
      </div>
    </div>
  );
}
