// Spec file 00 row 91 (AUD-00-046-C): AI strategy and telemetry consent step. The analytics card writes the
// analytics.optIn command (off until the user turns it on). Continue stays disabled until the legal acknowledgement is ticked.
import { createSignal } from 'solid-js';
import { t as tr } from '../i18n';
import { command, notify } from '../api';

export default function AiStrategy(props: { onFree: () => void; onPaid: () => void }) {
  const [analytics, setAnalytics] = createSignal(false);
  const [accepted, setAccepted] = createSignal(false);
  const [saving, setSaving] = createSignal(false);

  async function toggleAnalytics() {
    const next = !analytics();
    setSaving(true);
    try {
      await command('analytics.optIn', { optIn: next });
      setAnalytics(next);
    } catch {
      notify(tr('analyticsSaveFailed'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div class="onboarding-auth ai-strategy">
      <h2>{tr('aiStrategyTitle')}</h2>
      <button type="button" class="ai-strategy-choice" onClick={props.onFree}>
        <strong>{tr('aiStrategyFree')}</strong>
        <small>{tr('aiStrategyFreeHint')}</small>
      </button>
      <button type="button" class="ai-strategy-choice" onClick={props.onPaid}>
        <strong>{tr('aiStrategyPaid')}</strong>
        <small>{tr('aiStrategyPaidHint')}</small>
      </button>
      <div class="ai-strategy-analytics">
        <div>
          <strong>{tr('analyticsTitle')}</strong>
          <small>{tr('analyticsHint')}</small>
        </div>
        <button
          type="button"
          role="switch"
          class="ai-strategy-switch"
          aria-label={tr('analyticsTitle')}
          aria-checked={analytics() ? 'true' : 'false'}
          disabled={saving()}
          onClick={toggleAnalytics}
        />
      </div>
      <label class="ai-strategy-legal">
        <input
          type="checkbox"
          checked={accepted()}
          onChange={(e) => setAccepted(e.currentTarget.checked)}
        />
        <span>{tr('legalAcknowledge')}</span>
      </label>
      <button type="button" class="primary" disabled={!accepted()} onClick={props.onFree}>
        {tr('strategyContinue')}
      </button>
    </div>
  );
}
