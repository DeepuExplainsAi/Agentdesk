import { t as tr } from '../i18n';
import { createSignal, For, Show } from 'solid-js';
/** No invented installation target. Dismissal belongs to this browser and server origin. */
export default function SidebarPromos() {
  const [dismissed, setDismissed] = createSignal<string[]>(
    ['phone', 'extension'].filter(
      (id) => localStorage.getItem('agentdesk:promo:' + id) === 'dismissed',
    ),
  );
  return (
    <For
      each={[
        {
          id: 'phone',
          name: 'Phone app',
          reason: 'Native phone app has no published store target.',
        },
        {
          id: 'extension',
          name: 'Browser extension',
          reason:
            'No extension store listing. Manual developer installation is described in General settings.',
        },
      ]}
    >
      {(promo) => (
        <Show when={!dismissed().includes(promo.id)}>
          <section class="sidebar-promo" aria-label={promo.name}>
            <strong>{promo.name}</strong>
            <button
              aria-label={tr('m351bf5051aac', { v0: promo.name })}
              onClick={() => {
                localStorage.setItem('agentdesk:promo:' + promo.id, 'dismissed');
                setDismissed([...dismissed(), promo.id]);
              }}
            >
              ×
            </button>
            <button disabled title={promo.reason}>
              {tr('m6e9a36c65f6e')}
            </button>
            <small class="soon-reason">{promo.reason}</small>
          </section>
        </Show>
      )}
    </For>
  );
}
