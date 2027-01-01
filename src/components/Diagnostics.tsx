import { createSignal, Show, For } from 'solid-js';
import { t as tr } from '../i18n';
import { command, snapshot } from '../api';
import { pickTurn } from '../turn-pick';

/** Owner-only: exports the diagnostics zip and shows the steps of the most recent turn. */
export function DiagnosticsPanel() {
  const [busy, setBusy] = createSignal(false);
  const [started, setStarted] = createSignal(false);
  const [error, setError] = createSignal('');
  const [turn, setTurn] = createSignal<any>();
  const [noTurn, setNoTurn] = createSignal(false);
  const [noSteps, setNoSteps] = createSignal(false);
  const [olderTurn, setOlderTurn] = createSignal<any>();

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
      setStarted(true);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function loadTurn() {
    const pick = pickTurn(snapshot()?.deliveries ?? []);
    setNoTurn(!pick);
    setNoSteps(false);
    setTurn(undefined);
    setOlderTurn(undefined);
    if (!pick) return;
    try {
      const out = await command<any>('turn.steps', { deliveryId: pick.delivery.id });
      setTurn(out);
      // The pick is an older turn when the newest one made no tool calls: name it, so the steps are not
      // read as the latest turn's.
      if (!pick.newest)
        setOlderTurn({
          agent: out.agent || '',
          time: new Date(pick.delivery.createdAt ?? 0).toLocaleString(),
        });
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
        <Show when={started()}>
          <span role="status">{tr('c3DownloadStarted')}</span>
        </Show>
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
      <Show when={olderTurn()}>
        <p role="status">{tr('diagOlderTurn', olderTurn())}</p>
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
