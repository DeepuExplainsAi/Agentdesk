import { createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { t as tr } from '../i18n';
import { Toggle } from './UI';
import {
  NET_WINDOW_MS,
  pollingEnabled,
  recentRequests,
  setPolling,
  type NetKind,
} from '../net-log';

const kindKey: Record<NetKind, string> = {
  command: 'm6ba6b52ef01d',
  request: 'm0866d648739e',
  stream: 'm463f0e5e3b13',
  timer: 'mcffed223daee',
};

/** The requests this app sends from this browser, for the last minute. Rows age out on their own. */
export default function Network() {
  const [now, setNow] = createSignal(Date.now());
  onMount(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    onCleanup(() => clearInterval(timer));
  });
  const rows = () => recentRequests(now()).slice().reverse();
  return (
    <div class="page-content network-page">
      <div class="page-heading">
        <div>
          <div class="eyebrow">{tr('m206da8c7fc54')}</div>
          <h1>{tr('m98e7e8609025')}</h1>
        </div>
      </div>
      <p>{tr('m4a2256229501')}</p>
      <div class="network-switch">
        <Toggle value={pollingEnabled()} onChange={setPolling} label={tr('mbf72526d8f3f')} />
        <span>{tr('mbf72526d8f3f')}</span>
      </div>
      <p>{pollingEnabled() ? tr('mcf0a871e2180') : tr('me61a2e14fba5')}</p>
      <h2>{tr('m130012fd57ca')}</h2>
      <Show
        when={rows().length > 0}
        fallback={<p data-testid="network-empty">{tr('m37d24b024a77')}</p>}
      >
        <table data-testid="network-list">
          <thead>
            <tr>
              <th>{tr('mef2a30d7c93a')}</th>
              <th>{tr('m47932d5f8a1a')}</th>
              <th>{tr('md1fb8c136dbf')}</th>
              <th>{tr('m507e9e1c3aa6')}</th>
            </tr>
          </thead>
          <tbody>
            <For each={rows()}>
              {(row) => (
                <tr>
                  <td>{new Date(row.at).toLocaleTimeString()}</td>
                  <td>{tr(kindKey[row.kind])}</td>
                  <td>{row.name}</td>
                  <td>{row.status}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </Show>
      <small>{tr('mb1cafd6e0dc4', { seconds: NET_WINDOW_MS / 1000 })}</small>
    </div>
  );
}
