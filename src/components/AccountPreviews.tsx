import { label as displayLabel } from '../i18n';
import { t as tr } from '../i18n';
import { Ownership } from './Account';
import { For } from 'solid-js';
import Icon from './Icon';
import Avatar from './Avatar';
/** Reference-shaped account screens without fabricated money, links or people. */
export function BillingPreview(props: { onCredits: () => void }) {
  return (
    <div class="billing-preview">
      <h3>{tr('mc011d6097bfb')}</h3>
      <p>{tr('m4b0bd1963527')}</p>
      <section class="preview-group filled">
        <div class="preview-row">
          <Icon name="shield" />
          <span>
            <strong>
              {tr('m3bc345db5de1')}
              <small class="badge">{tr('m124cb16a3b2b')}</small>
            </strong>
            <small>{tr('mefdbb423e045')}</small>
          </span>
        </div>
        <div class="preview-row">
          <Icon name="library" />
          <span>
            <strong>{tr('m7ed91398431c')}</strong>
            <small>{tr('m189361a6ade8')}</small>
            <span class="soon-reason">{tr('soonPurchase')}</span>
          </span>
          <button class="primary" disabled>
            {tr('md8daba395c47')}
          </button>
        </div>
      </section>
      <hr />
      <h3>{tr('m2a6b24ad2872')}</h3>
      <section class="preview-group">
        <div class="preview-row">
          <Icon name="sparkles" />
          <span>
            <strong>{tr('m23fe9ec0df0e')}</strong>
            <small>{tr('m05001861a703')}</small>
            <small>{tr('m8a78d12426ea')}</small>
          </span>
          <button class="primary" onClick={props.onCredits}>
            {tr('mfd70f8c19e46')}
          </button>
        </div>
      </section>
      <p>{tr('mb19f5c7b8802')}</p>
      <section class="preview-group">
        <For each={['Local workspace', 'Hosted servers', 'Shared team servers']}>
          {(label) => (
            <div class="preview-row">
              <span class="server-square orange" />
              <span>
                <strong>{displayLabel(label)}</strong>
                <small>{tr('m10b8e8d388c7')}</small>
                <span class="soon-reason">{tr('soonPurchase')}</span>
              </span>
              <button class="subtle" disabled>
                {tr('mfd70f8c19e46')}
              </button>
            </div>
          )}
        </For>
      </section>
      <header class="preview-heading">
        <h3>{tr('m38da1505ca83')}</h3>
        <div class="segment">
          <For each={['All', 'Used', 'Added']}>
            {(label) => <button disabled>{displayLabel(label)}</button>}
          </For>
          <span class="soon-reason">{tr('soonPurchase')}</span>
        </div>
      </header>
      <section class="preview-group preview-empty">{tr('md40bce8e2246')}</section>
    </div>
  );
}
export function InviteFriendsPreview() {
  return (
    <section>
      <h2>{tr('m7a143fde8bff')}</h2>
      <p>{tr('m51daccea698a')}</p>
      <Ownership />
    </section>
  );
}
