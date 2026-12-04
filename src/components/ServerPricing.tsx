import { t as tr } from '../i18n';
import { manageDialog } from './UI';
import { For, createSignal } from 'solid-js';
import Icon from './Icon';
export default function ServerPricing(props: { onClose: () => void }) {
  let dialog!: HTMLElement;
  manageDialog(() => dialog, props.onClose);
  const [period, setPeriod] = createSignal('Monthly');
  const [plan, setPlan] = createSignal('Your computer');
  const [license, setLicense] = createSignal('Personal use');
  return (
    <section
      ref={dialog}
      class="server-pricing-page"
      role="dialog"
      aria-label={tr('m13a31d79fccc')}
      aria-modal="true"
    >
      <header>
        <div class="segment">
          <For each={['Monthly', 'Yearly']}>
            {(name) => (
              <button classList={{ active: period() === name }} onClick={() => setPeriod(name)}>
                {name}
              </button>
            )}
          </For>
        </div>
        <span>{tr('m335e09cd289e')}</span>
        <button class="subtle" onClick={props.onClose}>
          {tr('m76ecf90364df')}
          <Icon name="close" />
        </button>
      </header>
      <div class="pricing-body">
        <section>
          <h2>{tr('maa4682c5d8be')}</h2>
          <p>{tr('m45c06c7bff68')}</p>
          <div class="pricing-choices">
            <For each={['Your computer', 'Starter', 'Standard', 'Pro']}>
              {(name) => (
                <button
                  aria-pressed={plan() === name}
                  classList={{ selected: plan() === name }}
                  onClick={() => setPlan(name)}
                >
                  <i />
                  <span>
                    <strong>{name}</strong>
                    <small>
                      {name === 'Your computer'
                        ? 'Available locally'
                        : 'Coming soon · Hosting unavailable'}
                    </small>
                  </span>
                  <span>{name === 'Your computer' ? 'Local' : '—'}</span>
                </button>
              )}
            </For>
          </div>
          <h3>{plan()}</h3>
          <p>
            {plan() === 'Your computer'
              ? 'Runs in this local-owner workspace.'
              : 'Hosted infrastructure is not connected.'}
          </p>
          <ul>
            <li>{tr('m94f700141842')}</li>
            <li>{tr('m04608d804b4a')}</li>
            <li>{tr('mf7db8efcf012')}</li>
          </ul>
        </section>
        <section>
          <h2>{tr('mc011d6097bfb')}</h2>
          <p>{tr('m60846afc3ab4')}</p>
          <div class="pricing-choices">
            <For each={['Personal use', 'Starter license', 'Team license']}>
              {(name) => (
                <button
                  aria-pressed={license() === name}
                  classList={{ selected: license() === name }}
                  onClick={() => setLicense(name)}
                >
                  <i />
                  <span>
                    <strong>{name}</strong>
                    <small>
                      {name === 'Personal use'
                        ? 'Local web build'
                        : 'Coming soon · Licensing unavailable'}
                    </small>
                  </span>
                  <span>—</span>
                </button>
              )}
            </For>
          </div>
          <h3>{license()}</h3>
          <p>{tr('m309d479c6cc9')}</p>
          <ul>
            <li>{tr('m4d557dcf921b')}</li>
            <li>{tr('m72a58aea7adf')}</li>
          </ul>
        </section>
      </div>
      <footer>
        <div>
          <strong>{tr('ma7c004fab756')}</strong>
          <small>{tr('m4e269a9c31bd')}</small>
        </div>
        <div class="pricing-checkout">
          <div class="pricing-billing-fields">
            <label>
              {tr('m39ea78457092')}
              <select disabled aria-label={tr('m39ea78457092')}>
                <option>{tr('m4f7d64017689')}</option>
              </select>
            </label>
            <label>
              {tr('m3600affd633c')}
              <input disabled aria-label={tr('mb39071d6ed2b')} placeholder={tr('mca1844969742')} />
            </label>
          </div>
          <label class="pricing-consent">
            <input type="checkbox" disabled />
            {tr('m74ec76751d20')}
          </label>
          <label class="pricing-consent">
            <input type="checkbox" disabled />
            {tr('m9bff4ec1139b')}
          </label>
          <button class="primary" disabled>
            {tr('md80d014d4bea')}
          </button>
        </div>
      </footer>
    </section>
  );
}
