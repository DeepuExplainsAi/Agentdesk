import { For } from 'solid-js';
import Icon from './Icon';
import Avatar from './Avatar';
/** Reference-shaped account screens without fabricated money, links or people. */
export function BillingPreview(props: { onCredits: () => void }) {
  return (
    <div class="billing-preview">
      <h3>License</h3>
      <p>For work at a company. It does not include a server.</p>
      <section class="preview-group filled">
        <div class="preview-row">
          <Icon name="shield" />
          <span>
            <strong>
              Personal use <small class="badge">Local preview</small>
            </strong>
            <small>No account license is connected.</small>
          </span>
        </div>
        <div class="preview-row">
          <Icon name="library" />
          <span>
            <strong>Commercial license</strong>
            <small>Starter for one user, or Team for two or more.</small>
          </span>
          <button class="primary" disabled>
            Buy a license · Coming soon
          </button>
        </div>
      </section>
      <hr />
      <h3>Credits</h3>
      <section class="preview-group">
        <div class="preview-row">
          <Icon name="sparkles" />
          <span>
            <strong>Balance unavailable</strong>
            <small>Your credits · Coming soon</small>
            <small>Billing is not connected. No purchases or expiry dates are available.</small>
          </span>
          <button class="primary" onClick={props.onCredits}>
            Buy credits
          </button>
        </div>
      </section>
      <p>Server credits</p>
      <section class="preview-group">
        <For each={['Local workspace', 'Hosted servers', 'Shared team servers']}>
          {(label) => (
            <div class="preview-row">
              <span class="server-square orange" />
              <span>
                <strong>{label}</strong>
                <small>Coming soon · No credit balance available</small>
              </span>
              <button class="subtle" disabled>
                Buy credits
              </button>
            </div>
          )}
        </For>
      </section>
      <header class="preview-heading">
        <h3>Activity</h3>
        <div class="segment">
          <For each={['All', 'Used', 'Added']}>{(label) => <button disabled>{label}</button>}</For>
        </div>
      </header>
      <section class="preview-group preview-empty">
        Coming soon · No billing activity is available.
      </section>
    </div>
  );
}
export function InviteFriendsPreview() {
  return (
    <div class="referral-preview">
      <div class="referral-art">
        <Avatar shape={6} hue={280} size="var(--size-38px)" />
        <span>
          <small>Invite friends · Coming soon</small>
          <small>Rewards · Not connected</small>
        </span>
      </div>
      <h3>Your link</h3>
      <div class="referral-link">
        <input
          aria-label="Referral link"
          placeholder="Coming soon · No referral link has been created"
          disabled
        />
        <button class="subtle" disabled>
          <Icon name="copy" />
          Copy link
        </button>
      </div>
      <div class="referral-stats preview-group filled">
        <For each={['Your credit', 'Waiting', 'Earned in total']}>
          {(label) => (
            <section>
              <small>{label}</small>
              <strong>—</strong>
              <p>Coming soon · No account data.</p>
            </section>
          )}
        </For>
      </div>
      <header class="preview-heading">
        <h3>Friends</h3>
        <div class="segment">
          <For each={['All', 'Paying', 'No plan', 'Stopped']}>
            {(label) => <button disabled>{label}</button>}
          </For>
        </div>
      </header>
      <section class="preview-group">
        <p class="preview-empty">Coming soon · No invitations sent or friends stored.</p>
        <For each={[0, 1, 2, 3, 4]}>
          {() => (
            <div class="preview-skeleton" aria-hidden="true">
              <i />
              <i />
            </div>
          )}
        </For>
      </section>
    </div>
  );
}
