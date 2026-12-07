import TeamDepth from './TeamDepth';
import { label as displayLabel } from '../i18n';
import { t as tr, label } from '../i18n';
import { Ownership } from './Account';
import Avatar from './Avatar';
import ServerPricing from './ServerPricing';
import IntegrationPreviews from './IntegrationPreviews';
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
      <section class="team-intro">
        <div class="team-original-avatars" aria-hidden="true">
          <For each={[4, 1, 8, 0, 3, 6, 10]}>
            {(shape, index) => (
              <Avatar shape={shape} hue={210 + index() * 38} size="var(--size-48px)" />
            )}
          </For>
        </div>
        <h1>{tr('m5c272a541be2')}</h1>
        <p>{tr('m1d027327b729')}</p>
        <div class="team-plan-card">
          <div>
            <small>{tr('md9ab76c650a6')}</small>
            <h2>{tr('m140cb839f2c1')}</h2>
            <p>
              {tr('m606713b84c3d')}
              <br />
              {tr('m33e52940914b')}
            </p>
            <button class="subtle server-pricing-link" onClick={() => setPricing(true)}>
              {tr('m81925dff90ac')}
            </button>
          </div>
          <div>
            <strong>{tr('m4f7d64017689')}</strong>
            <small>{tr('m13cc9ee81c07')}</small>
            <button class="primary" disabled>
              {tr('mcc0e38da9c41')}
            </button>
          </div>
        </div>
        <label class="team-legal">
          <input type="checkbox" disabled />
          {tr('m74eee6bf2c7a')}
        </label>
      </section>
      <Show when={pricing()}>
        <ServerPricing onClose={() => setPricing(false)} />
      </Show>
      <div class="list-toolbar">
        <div class="segment">
          <For each={['Members', 'Roles & access', 'Remote & mobile']}>
            {(v) => (
              <button classList={{ active: tab() === v }} onClick={() => setTab(v)}>
                {displayLabel(v)}
              </button>
            )}
          </For>
        </div>
        <Badge>
          {snapshot()?.agents.length || 0}
          {tr('me9d30a490102')}
        </Badge>
      </div>
      <Show when={tab() === 'Members'}>
        <Ownership />
        <TeamDepth />
      </Show>
      <Show when={tab() === 'Roles & access'}>
        <div class="notice">
          <Icon name="lock" size="var(--size-16px)" />
          {tr('me628fe10809e')}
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
                  'Manage secure storage and backups',
                  'Grant or revoke member access',
                ],
              },
              {
                name: 'Admin',
                description: 'A trusted pair of hands.',
                rights: [
                  'Manage teammates and channels',
                  'Invite and manage members',
                  'Manage shared workflows (MCP owner-only)',
                  'Manage shared resources',
                ],
              },
              {
                name: 'Read-only',
                description: 'Read permitted conversations without changes.',
                rights: [
                  'See explicitly granted agents',
                  'Read permitted channels and threads',
                  'Search permitted conversations',
                  'No writes or browser actions',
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
                <h3>{label(role.name)}</h3>
                <p>{label(role.description)}</p>
                <For each={role.rights}>
                  {(right) => (
                    <span>
                      <Icon name="check" size="var(--size-11px)" />
                      {label(right)}
                    </span>
                  )}
                </For>
                <Badge>{tr('ma3317a3f1cdc')}</Badge>
              </div>
            )}
          </For>
        </div>
        <div class="section-heading space">
          <h2>{tr('m96d8e0d5e663')}</h2>
          <button class="subtle small" onClick={() => setTab('Members')}>
            {tr('m950bd15c7370')}
          </button>
        </div>
        <div class="access-reference">
          <For
            each={[
              ['None', 'Agent is not visible.'],
              ['Read-only', 'Granted accounts may read conversations, not write.'],
              ['Member', 'Granted accounts may chat, queue, and interrupt.'],
              ['Owner / Admin', 'Workspace management; host MCP is owner-only.'],
            ]}
          >
            {([level, description]) => (
              <div>
                <strong>{label(level)}</strong>
                <span>{label(description)}</span>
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
                    'Remote machine control requires an independently configured relay and host pairing. This preview does not create either.',
                },
                {
                  icon: 'globe',
                  name: 'Your phone, your flow',
                  description:
                    'Install this web app from a secure phone browser. Owner push subscriptions and the offline reconnect shell are in General settings; real push services are untested. Native clients and pairing QR remain unavailable.',
                },
                {
                  icon: 'market',
                  name: 'A little help in your browser',
                  description:
                    'Load the companion from extension/ and pair from General settings. Installation is manual; this preview cannot detect installed extensions.',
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
                <h3>{label(c.name)}</h3>
                <p>{label(c.description)}</p>
                <button class="subtle small" disabled title={label(c.description)}>
                  {tr('mca1844969742')}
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
  return (
    <Modal title={tr('m7a143fde8bff')} onClose={props.onClose}>
      <Ownership />
    </Modal>
  );
}
