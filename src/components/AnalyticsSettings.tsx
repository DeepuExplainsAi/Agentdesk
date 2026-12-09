import { Show, createResource } from 'solid-js';
import { command, notify } from '../api';
import { t as tr } from '../i18n';

/** Anonymous usage numbers. The state comes from the server; nothing is shown as sent. */
export default function AnalyticsSettings() {
  const [status, { refetch }] = createResource(() => command('analytics.status'));
  const set = async (optIn: boolean) => {
    try {
      await command('analytics.optIn', { optIn });
    } catch {
      notify(tr('r19AnalyticsFailed'));
    }
    void refetch();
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
        <label class="inline-check">
          <input
            type="checkbox"
            checked={!!status()?.optIn}
            disabled={!status()}
            onChange={(e) => void set(e.currentTarget.checked)}
          />
          <span>{tr('r19AnalyticsToggle')}</span>
        </label>
      </div>
    </div>
  );
}
