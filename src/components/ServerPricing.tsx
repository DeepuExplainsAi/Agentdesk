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
      aria-label="Server pricing preview"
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
        <span>Pricing unavailable · Coming soon</span>
        <button class="subtle" onClick={props.onClose}>
          Close preview <Icon name="close" />
        </button>
      </header>
      <div class="pricing-body">
        <section>
          <h2>Hosted server</h2>
          <p>Choose where your agents run.</p>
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
            <li>Agents and workspace data</li>
            <li>No remote service is provisioned</li>
            <li>No prices or quotas are inferred</li>
          </ul>
        </section>
        <section>
          <h2>License</h2>
          <p>For personal use or work at a company.</p>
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
          <p>This is a layout preview, not a purchase or license grant.</p>
          <ul>
            <li>No subscriptions are created</li>
            <li>No payment information is collected</li>
          </ul>
        </section>
      </div>
      <footer>
        <div>
          <strong>Total unavailable</strong>
          <small>
            Coming soon · Hosted servers, license checkout and subscriptions are not connected. No
            payment will be requested.
          </small>
        </div>
        <div class="pricing-checkout">
          <div class="pricing-billing-fields">
            <label>
              Billing country
              <select disabled aria-label="Billing country">
                <option>Coming soon</option>
              </select>
            </label>
            <label>
              Tax ID (optional)
              <input disabled aria-label="Tax ID" placeholder="Unavailable" />
            </label>
          </div>
          <label class="pricing-consent">
            <input type="checkbox" disabled />
            Purchasing terms and billing services are coming soon.
          </label>
          <label class="pricing-consent">
            <input type="checkbox" disabled />
            No subscription, hosted server or license will be created.
          </label>
          <button class="primary" disabled>
            Create a server · Coming soon
          </button>
        </div>
      </footer>
    </section>
  );
}
