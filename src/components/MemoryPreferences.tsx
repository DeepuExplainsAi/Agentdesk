import { t as tr } from '../i18n';
import { createSignal, For, Show, onMount } from 'solid-js';
import { command, snapshot, setSnapshot } from '../api';
import type { Snapshot } from '../../shared/types';
export default function MemoryPreferences() {
  const settings = () => snapshot()?.settings;
  const [depth, setDepth] = createSignal(Number(settings()?.memoryDepth || 5));
  const [turns, setTurns] = createSignal(Number(settings()?.memoryReviewTurns || 10));
  const [idle, setIdle] = createSignal(Number(settings()?.memoryReviewIdleMinutes || 30));
  const [enabled, setEnabled] = createSignal(!!settings()?.memoryReviewEnabled);
  const [reviews, setReviews] = createSignal<any[]>([]),
    [error, setError] = createSignal(''),
    [busy, setBusy] = createSignal(false);
  const refresh = async () => {
    try {
      setReviews((await command('depth.list')).reviews.filter((r: any) => r.status === 'pending'));
    } catch {
      setError('Could not load owner review proposals.');
    }
  };
  onMount(() => void refresh());
  return (
    <section>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            await command('settings.update', {
              memoryDepth: depth(),
              memoryReviewEnabled: enabled(),
              memoryReviewTurns: turns(),
              memoryReviewIdleMinutes: idle(),
            });
            setSnapshot(await command<Snapshot>('workspace.snapshot'));
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <h3>{tr('mcf86aa3a2ab9')}</h3>
        <p>{tr('mf5df4c2b0ed9')}</p>
        <fieldset class="memory-policy" disabled={busy()}>
          <label>
            {tr('mf79f62ed1243')}
            <input
              required
              type="number"
              min="1"
              max="50"
              value={depth()}
              onInput={(e) => setDepth(e.currentTarget.valueAsNumber)}
            />
          </label>
          <label class="check-row">
            <input
              type="checkbox"
              checked={enabled()}
              onChange={(e) => setEnabled(e.currentTarget.checked)}
            />
            {tr('mb91859001a0a')}
          </label>
          <label>
            {tr('m7bba4cf4586d')}
            <input
              required
              type="number"
              min="1"
              max="1000"
              value={turns()}
              onInput={(e) => setTurns(e.currentTarget.valueAsNumber)}
            />
          </label>
          <label>
            {tr('mce6e9797d241')}
            <input
              required
              type="number"
              min="1"
              max="1440"
              value={idle()}
              onInput={(e) => setIdle(e.currentTarget.valueAsNumber)}
            />
          </label>
          <button>{tr('m94c131455a3a')}</button>
        </fieldset>
      </form>
      <button class="memory-refresh" disabled={busy()} onClick={() => void refresh()}>
        {tr('me84370841207')}
      </button>
      <For each={reviews()}>
        {(r) => (
          <article>
            <strong>{snapshot()?.agents.find((a) => a.id === r.agentId)?.name}</strong>
            <p>{r.text}</p>
            <For each={[true, false]}>
              {(approved) => (
                <button
                  disabled={busy()}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    try {
                      await command('review.decide', { id: r.id, approved });
                      await refresh();
                      setSnapshot(await command<Snapshot>('workspace.snapshot'));
                    } catch (e) {
                      setError(e instanceof Error ? e.message : String(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {approved ? tr('md095f2cd0ca2') : tr('m8c3acdbb3b99')}
                </button>
              )}
            </For>
          </article>
        )}
      </For>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
    </section>
  );
}
