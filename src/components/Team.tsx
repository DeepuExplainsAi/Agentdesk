import { createSignal, For, Show } from 'solid-js';
import { snapshot, act, notify } from '../api';
import Icon from './Icon';
import { Badge, Modal, Field, Empty } from './UI';
export default function Team() {
  const [pricing, setPricing] = createSignal(false);
  const [tab, setTab] = createSignal('Members');
  const [invite, setInvite] = createSignal(false);
  return (
    <div class="page-content team-page">
      <div class="page-heading">
        <div>
          <div class="eyebrow">GOOD WORK IS A TEAM SPORT</div>
          <h1>A little better, together.</h1>
          <p>Your people. Your teammates. One shared sense of what’s next.</p>
        </div>
        <button class="primary" onClick={() => setInvite(true)}>
          <Icon name="plus" size="var(--size-14px)" />
          Invite preview
        </button>
      </div>
      <button class="subtle server-pricing-link" onClick={() => setPricing(true)}>
        <Icon name="plus" size="var(--size-15px)" />
        Add a server · Coming soon
      </button>
      <Show when={pricing()}>
        <Modal title="Add a server · Pricing preview" onClose={() => setPricing(false)}>
          <p>
            Coming soon · Hosted servers, license checkout and subscriptions are not connected. No
            payment will be requested.
          </p>
          <div class="server-plan-grid">
            <section>
              <h3>Hosted server</h3>
              <p>Run AgentDesk for your team.</p>
              <For each={['Your computer', 'Starter', 'Standard', 'Pro']}>
                {(name) => (
                  <div>
                    <strong>{name}</strong>
                    <small>
                      {name === 'Your computer'
                        ? 'Available locally'
                        : 'Coming soon · No plan available'}
                    </small>
                  </div>
                )}
              </For>
            </section>
            <section>
              <h3>License</h3>
              <p>Workplace plans</p>
              <For each={['Personal use', 'Starter license', 'Team license']}>
                {(name) => (
                  <div>
                    <strong>{name}</strong>
                    <small>
                      {name === 'Personal use'
                        ? 'Local web build'
                        : 'Coming soon · No purchase available'}
                    </small>
                  </div>
                )}
              </For>
            </section>
          </div>
          <footer class="modal-footer">
            <button class="subtle" onClick={() => setPricing(false)}>
              Close preview
            </button>
            <button class="primary" disabled>
              Create a server · Coming soon
            </button>
          </footer>
        </Modal>
      </Show>
      <div class="team-banner">
        <div class="team-avatar-group">
          <span>D</span>
          <span>✳</span>
          <span>+</span>
        </div>
        <div>
          <h3>One workspace. Room to grow.</h3>
          <p>For now, this space belongs to you. Secure team connections are coming next.</p>
        </div>
        <Badge>LOCAL OWNER MODE</Badge>
      </div>
      <div class="list-toolbar">
        <div class="segment">
          <For each={['Members', 'Roles & access', 'Remote & mobile']}>
            {(v) => (
              <button classList={{ active: tab() === v }} onClick={() => setTab(v)}>
                {v}
              </button>
            )}
          </For>
        </div>
        <Badge>{snapshot()?.agents.length || 0} AI teammates · 1 local owner</Badge>
      </div>
      <Show when={tab() === 'Members'}>
        <div class="record-list">
          <div>
            <span class="profile-bubble small-profile">
              {(snapshot()?.settings.profileName || 'You').slice(0, 1)}
            </span>
            <span class="record-title">
              <strong>
                {snapshot()?.settings.profileName || 'You'} <span class="you-label">(you)</span>
              </strong>
              <small>Local workspace owner · This computer</small>
            </span>
            <Badge tone="green">Owner</Badge>
          </div>
        </div>
        <div class="notice">
          <Icon name="shield" size="var(--size-16px)" />
          This server is a trusted local-owner build, not a public multi-user service. Anyone with
          access to the preview can access this workspace. Do not put sensitive production data
          here.
        </div>
        <Empty
          icon="users"
          title="A good place to come together."
          description="Team invitations, authenticated member sessions, and agent-level access need an account and relay service. No members have been invited."
        >
          <button class="subtle" onClick={() => setInvite(true)}>
            Preview an invitation
            <Icon name="arrow" size="var(--size-13px)" />
          </button>
        </Empty>
      </Show>
      <Show when={tab() === 'Roles & access'}>
        <div class="notice">
          <Icon name="lock" size="var(--size-16px)" />
          Role reference only. Multi-user authorization is not enabled. These are not editable
          access controls.
        </div>
        <div class="role-grid">
          <For
            each={[
              {
                name: 'Owner',
                description: 'A home for the whole workspace.',
                rights: [
                  'Workspace administration',
                  'Manage agents and their data',
                  'Billing and secure storage',
                  'Grant or revoke member access',
                ],
              },
              {
                name: 'Admin',
                description: 'A trusted pair of hands.',
                rights: [
                  'Manage teammates and channels',
                  'Invite and manage members',
                  'Configure server integrations',
                  'Manage shared resources',
                ],
              },
              {
                name: 'Member',
                description: 'The right space to contribute.',
                rights: [
                  'See permitted teammates',
                  'Chat when access allows',
                  'View shared channels',
                  'No owner-only actions',
                ],
              },
            ]}
          >
            {(role) => (
              <div>
                <span class="list-icon">
                  <Icon
                    name={
                      role.name === 'Owner'
                        ? 'shield'
                        : role.name === 'Admin'
                          ? 'settings'
                          : 'users'
                    }
                    size="var(--size-19px)"
                  />
                </span>
                <h3>{role.name}</h3>
                <p>{role.description}</p>
                <For each={role.rights}>
                  {(right) => (
                    <span>
                      <Icon name="check" size="var(--size-11px)" />
                      {right}
                    </span>
                  )}
                </For>
                <Badge>Coming soon</Badge>
              </div>
            )}
          </For>
        </div>
        <div class="section-heading space">
          <h2>Per-agent access levels</h2>
          <Badge>REFERENCE</Badge>
        </div>
        <div class="access-reference">
          <For
            each={[
              ['None', 'Agent is not visible.'],
              ['View', 'Read conversations.'],
              ['Chat', 'Message, queue, and interrupt.'],
              ['Manage', 'Edit settings, skills, memories, and routines.'],
            ]}
          >
            {([level, description]) => (
              <div>
                <strong>{level}</strong>
                <span>{description}</span>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={tab() === 'Remote & mobile'}>
        <div class="remote-grid">
          <For
            each={
              [
                {
                  icon: 'monitor',
                  name: 'Another computer',
                  description:
                    'A secure connection to the machine where your agents run. WebRTC relay and host pairing are coming soon.',
                },
                {
                  icon: 'globe',
                  name: 'Your phone, your flow',
                  description:
                    'This web app adapts to small screens. Native mobile clients, pairing QR, voice, and push are coming soon.',
                },
                {
                  icon: 'market',
                  name: 'A little help in Chrome',
                  description:
                    'A browser extension with shared tabs and quick conversations. Coming soon; no extension is installed.',
                },
                {
                  icon: 'pointer',
                  name: 'Remote desktop',
                  description:
                    'Native display streaming and desktop control need the desktop runtime and explicit OS permissions.',
                },
              ] as const
            }
          >
            {(c) => (
              <div>
                <span class="list-icon">
                  <Icon name={c.icon} size="var(--size-22px)" />
                </span>
                <h3>{c.name}</h3>
                <p>{c.description}</p>
                <button
                  class="subtle small"
                  onClick={() =>
                    notify('Coming soon · ' + c.name + ' requires additional secure services.')
                  }
                >
                  Coming soon
                  <Icon name="arrow" size="var(--size-12px)" />
                </button>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={invite()}>
        <InvitePreview onClose={() => setInvite(false)} />
      </Show>
    </div>
  );
}
function InvitePreview(props: { onClose: () => void }) {
  const [email, setEmail] = createSignal('');
  const [role, setRole] = createSignal('member');
  const [message, setMessage] = createSignal('');
  return (
    <Modal
      title="Make a little room for someone."
      description="Invitation preview · No email or invite link will be sent."
      onClose={props.onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await act('team.invite', { email: email(), role: role() });
          if (r) setMessage(r.message);
        }}
      >
        <Field label="Email address">
          <input
            required
            type="email"
            placeholder="teammate@example.com"
            value={email()}
            onInput={(e) => setEmail(e.currentTarget.value)}
          />
        </Field>
        <Field label="Role">
          <select value={role()} onChange={(e) => setRole(e.currentTarget.value)}>
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </select>
        </Field>
        <div class="notice">
          <Icon name="shield" size="var(--size-15px)" />
          {message() ||
            'Secure account sign-in, invitation delivery, and remote access are coming soon. The email is validated locally by the server but is not stored or sent.'}
        </div>
        <footer class="modal-footer">
          <button type="button" class="subtle" onClick={props.onClose}>
            Close
          </button>
          <button class="primary">
            Preview invitation
            <Icon name="arrow" size="var(--size-14px)" />
          </button>
        </footer>
      </form>
    </Modal>
  );
}
export function Experimental(props: { kind: 'Email' | 'CRM' }) {
  return (
    <div class="page-content">
      <div class="page-heading">
        <div>
          <div class="eyebrow">A LITTLE FURTHER DOWN THE ROAD</div>
          <h1>
            {props.kind === 'Email'
              ? 'Your inbox, with a little breathing room.'
              : 'Keep the people behind the work in view.'}
          </h1>
          <p>
            {props.kind === 'Email'
              ? 'A thoughtful home for email, alongside your teammates.'
              : 'A shared picture of your customers and conversations.'}
          </p>
        </div>
        <Badge>EXPERIMENTAL · COMING SOON</Badge>
      </div>
      <Empty
        icon={props.kind === 'Email' ? 'mail' : 'users'}
        title={
          props.kind === 'Email'
            ? 'An inbox is taking shape.'
            : 'Good relationships, thoughtfully kept.'
        }
        description={
          props.kind === 'Email'
            ? 'IMAP, SMTP, mailbox folders and encrypted account connections are not yet implemented. No mailbox is connected.'
            : 'Customer records, plans, payment tracking, and agent-level CRM permissions are not yet implemented. No customer data is stored.'
        }
      >
        <button
          class="subtle"
          onClick={() =>
            notify('Coming soon · ' + props.kind + ' integration. No connection was made.')
          }
        >
          Coming soon
          <Icon name="arrow" size="var(--size-13px)" />
        </button>
      </Empty>
    </div>
  );
}
