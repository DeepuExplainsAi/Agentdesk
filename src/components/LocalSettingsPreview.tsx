import { t as tr } from '../i18n';
import { Connections } from './WebFeatures';
export function hasLocalPreview(tab: string) {
  return ['Remote desktop', 'Experimental'].includes(tab);
}
/** Implemented settings have dedicated surfaces; do not retain obsolete unavailable copies. */
export default function LocalSettingsPreview(props: { name: string }) {
  return props.name === 'Experimental' ? (
    <Connections />
  ) : (
    <section class="local-settings-preview">
      <h3>{tr('mddd0c93c2d1b')}</h3>
      <p>{tr('m37f24a5ef91d')}</p>
      <button disabled title={tr('m8e9ca6551434')}>
        {tr('mdd800c48d1dc')}
      </button>
    </section>
  );
}
