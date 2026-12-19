import { t as tr } from '../i18n';
import { Show, createSignal } from 'solid-js';
import { snapshot, command, setSnapshot } from '../api';
import type { Snapshot } from '../../shared/types';
import { Connections } from './WebFeatures';
export function hasLocalPreview(tab: string) {
  return ['Remote desktop', 'Experimental'].includes(tab);
}
/** Implemented settings have dedicated surfaces; do not retain obsolete unavailable copies. */
export default function LocalSettingsPreview(props: { name: string }) {
  const [busy, setBusy] = createSignal(false),
    [error, setError] = createSignal('');
  const toggle = async (key: string, value: boolean) => {
    setBusy(true);
    setError('');
    try {
      await command('settings.update', { [key]: value });
      setSnapshot(await command<Snapshot>('workspace.snapshot'));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return props.name === 'Experimental' ? (
    <section>
      <label class="check-row">
        <input
          type="checkbox"
          disabled={busy()}
          checked={snapshot()?.settings.experimentalConnections !== false}
          onChange={(e) => void toggle('experimentalConnections', e.currentTarget.checked)}
        />
        {tr('m4c143c030cc2')}{' '}
        {snapshot()?.settings.experimentalConnections !== false
          ? tr('m130011756125')
          : tr('mca7981b46ecf')}
      </label>
      <label class="check-row">
        <input
          type="checkbox"
          disabled={busy()}
          checked={snapshot()?.settings.memoryReviewEnabled === true}
          onChange={(e) => void toggle('memoryReviewEnabled', e.currentTarget.checked)}
        />
        {tr('mf52cabbd923c')}{' '}
        {snapshot()?.settings.memoryReviewEnabled === true
          ? tr('m130011756125')
          : tr('mca7981b46ecf')}
      </label>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
      <Show
        when={snapshot()?.settings.experimentalConnections !== false}
        fallback={<p>{tr('m14e29f25879f')}</p>}
      >
        <Connections />
      </Show>
    </section>
  ) : (
    <section class="local-settings-preview">
      <h3>{tr('mddd0c93c2d1b')}</h3>
      <p>{tr('m37f24a5ef91d')}</p>
      <label>
        {tr('m52e91897b9fa')}
        <input readonly value={location.origin} />
      </label>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(location.origin);
          } catch {
            setError('Clipboard unavailable; select and copy the address above.');
          }
        }}
      >
        {tr('m3f3f67d7fda4')}
      </button>
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
      <button disabled title={tr('m8e9ca6551434')}>
        {tr('mdd800c48d1dc')}
      </button>
      <p class="soon-reason">{tr('m8e9ca6551434')}</p>
    </section>
  );
}
