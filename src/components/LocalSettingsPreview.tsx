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
      <h3>Remote desktop</h3>
      <p>
        Unavailable: this server has no display-capture service, authenticated relay or reviewed
        remote-control protocol. The desktop wrapper is a local window, not remote desktop.
      </p>
      <button disabled title="No display/relay service is installed">
        Enable remote desktop · Unavailable
      </button>
    </section>
  );
}
