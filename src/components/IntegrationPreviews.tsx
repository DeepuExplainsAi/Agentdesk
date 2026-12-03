import { For, Show } from 'solid-js';
import Icon from './Icon';
export default function IntegrationPreviews(props: { kind: 'CRM' | 'Email' }) {
  return (
    <Show
      when={props.kind === 'CRM'}
      fallback={
        <div class="email-preview">
          <nav>
            <button class="primary" disabled>
              <Icon name="plus" />
              New email
            </button>
            <For
              each={['Inbox', 'Unread', 'Starred', 'Drafts', 'Sent', 'Archive', 'Folders', 'Tags']}
            >
              {(label, index) => (
                <button disabled classList={{ selected: index() === 0 }}>
                  <Icon name={index() === 2 ? 'sparkles' : 'mail'} />
                  {label}
                </button>
              )}
            </For>
            <small>Coming soon · No mailbox connected</small>
          </nav>
          <section class="email-list">
            <header>
              <strong>Inbox</strong>
              <Icon name="search" />
            </header>
            <p>No messages</p>
            <small>Coming soon · Connectors are unavailable.</small>
          </section>
          <section class="email-reader">
            <header>
              <Icon name="mail" />
              <span>No message selected</span>
              <button disabled aria-label="Archive email">
                <Icon name="folder" />
              </button>
              <button disabled aria-label="Delete email">
                <Icon name="trash" />
              </button>
              <button disabled aria-label="More email actions">
                <Icon name="more" />
              </button>
            </header>
            <div class="email-empty">
              Coming soon
              <br />
              <small>IMAP and SMTP are not connected. No emails are stored or sent.</small>
            </div>
            <footer>
              <textarea disabled placeholder="Reply · Coming soon" />
              <button class="primary" disabled>
                Send
              </button>
            </footer>
          </section>
        </div>
      }
    >
      <div class="crm-preview">
        <header>
          <div class="segment">
            <button class="active">Customers</button>
            <button disabled>Payments · Coming soon</button>
          </div>
          <div class="crm-actions">
            <button disabled aria-label="Search customers">
              <Icon name="search" />
            </button>
            <button class="subtle" disabled>
              Suggestions
            </button>
            <button class="primary" disabled>
              <Icon name="plus" />
              New
            </button>
          </div>
        </header>
        <div class="crm-toolbar">
          <span>0 customers</span>
          <button disabled>Add filter</button>
          <span class="spacer" />
          <button disabled>
            Columns <small>6 hidden</small>
          </button>
          <button disabled>
            <Icon name="download" />
            Export
          </button>
        </div>
        <div class="crm-empty">
          <strong>No customers yet</strong>
          <p>Coming soon · Customer records and payments are not connected.</p>
        </div>
      </div>
    </Show>
  );
}
