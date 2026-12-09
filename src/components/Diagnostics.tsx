import { createSignal, Show, For } from 'solid-js';
import { t as tr } from '../i18n';
import { command, snapshot } from '../api';

/** Owner-only: exports the diagnostics zip and shows the steps of the most recent turn. */
export function DiagnosticsPanel() {
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');
  const [turn, setTurn] = createSignal<any>();
  const [noTurn, setNoTurn] = createSignal(false);
  const [noSteps, setNoSteps] = createSignal(false);
  const sorted = () =>
    [...(snapshot()?.deliveries ?? [])].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  // The newest turn that made tool calls. A later routine run may have no steps, and an
  // empty list would hide the step that was asked about.
  const latest = () => sorted().find((d) => (d.workSteps?.length ?? 0) > 0) ?? sorted()[0];

  async function exportZip() {
    setBusy(true);
    setError('');
    try {
      const out = await command<{ filename: string; base64: string }>('diagnostics.export', {});
      const bytes = Uint8Array.from(atob(out.base64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = out.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function loadTurn() {
    const delivery = latest();
    setNoTurn(!delivery);
    setNoSteps(false);
    setTurn(undefined);
    if (!delivery) return;
    try {
      const out = await command<any>('turn.steps', { deliveryId: delivery.id });
      setTurn(out);
      setNoSteps(!out.steps?.length);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section
      class="settings-group diagnostics-panel"
      data-testid="diagnostics-panel"
      aria-label={tr('diagTitle')}
    >
      <h3>{tr('diagTitle')}</h3>
      <p>{tr('diagExportHint')}</p>
      <div class="diagnostics-actions">
        <button type="button" disabled={busy()} onClick={() => void exportZip()}>
          {tr('diagExport')}
        </button>
        <button type="button" onClick={() => void loadTurn()}>
          {tr('diagTurnTitle')}
        </button>
      </div>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
      <Show when={noTurn()}>
        <p>{tr('diagNoTurn')}</p>
      </Show>
      <Show when={noSteps()}>
        <p>{tr('diagNoSteps')}</p>
      </Show>
      <Show when={turn()}>
        <ol class="turn-steps">
          <For each={turn().steps}>
            {(step: any) => (
              <li>
                <strong>{step.tool}</strong>
                {`  ${step.outcome}  ${step.durationMs ?? 0}`}
                <pre>{JSON.stringify(step.inputShape)}</pre>
              </li>
            )}
          </For>
        </ol>
      </Show>
    </section>
  );
}
