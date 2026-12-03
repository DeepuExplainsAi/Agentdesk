import { For, Show } from 'solid-js';
import { snapshot, notify } from '../api';
import { Toggle } from './UI';
import Icon from './Icon';
import Avatar from './Avatar';
type Row = { name: string; hint: string; choice?: string; action?: string; plain?: boolean };
const layouts: Record<string, { heading: string; rows: Row[] }[]> = {
  'App behavior': [
    {
      heading: 'Start and quit',
      rows: [
        {
          name: 'Launch AgentDesk at login',
          hint: 'Open the app when you sign in to your computer.',
        },
        {
          name: 'Restore the last workspace on launch',
          hint: 'Bring back the workspace from your previous session.',
        },
        {
          name: 'Fast connections',
          hint: 'Keep the connection to your joined servers between launches.',
        },
        {
          name: 'Hold ⌘Q to quit',
          hint: 'Avoid quitting while your agents are working.',
          choice: 'While agents work',
        },
      ],
    },
    {
      heading: 'Background',
      rows: [
        {
          name: 'Show AgentDesk in the menu bar',
          hint: 'Keep a compact icon in the system menu bar.',
        },
        {
          name: 'Keep this computer awake',
          hint: 'Routines run on time while the computer is connected to power.',
        },
        { name: 'Also on battery', hint: 'Keep the computer awake when using battery power.' },
      ],
    },
  ],
  'Dynamic Island': [
    {
      heading: 'Behavior',
      rows: [
        {
          name: 'Show status in the MacBook notch',
          hint: 'Show agent activity and items that need attention at the top of the display.',
        },
        { name: 'Show idle island', hint: 'Show the app logo when no agents are working.' },
        {
          name: 'Show on additional displays',
          hint: 'Show the Dynamic Island on connected external displays.',
        },
        { name: 'Haptic feedback', hint: 'Use the force-touch trackpad for feedback.' },
      ],
    },
    {
      heading: 'Servers',
      rows: [
        { name: 'Local', hint: 'This computer only' },
        { name: 'Show servers that you add later', hint: 'Include new servers in the island.' },
      ],
    },
  ],
  'Agent dock': [
    {
      heading: 'Behavior',
      rows: [
        {
          name: 'Show the agent dock',
          hint: 'Have agents at the screen edge, ready for a quick chat.',
        },
        {
          name: 'Position',
          hint: 'Choose where the dock sits when AgentDesk is in the background.',
          choice: 'Above other apps',
        },
        { name: 'Display', hint: 'Choose a display for the dock.', choice: 'With the app' },
        { name: 'Screen edge', hint: 'Drag the dock or move it along the edge.', choice: 'Right' },
        {
          name: 'Dock size',
          hint: 'Change the size of the dock above other apps.',
          choice: '100%',
        },
        {
          name: 'Hide when not in use',
          hint: 'The dock slides into the edge. Move the pointer to show it.',
        },
        {
          name: 'Show a strip at the edge',
          hint: 'A strip remains visible when the dock is hidden.',
        },
        { name: 'Show finished work first', hint: 'Agents who need you appear first.' },
        {
          name: 'Show agents with new messages',
          hint: 'Show an agent when it receives a new message.',
        },
      ],
    },
    { heading: 'Agents on the dock', rows: [] },
  ],
  'Computer Use': [
    {
      heading: 'System permissions',
      rows: [
        { name: 'Screen Recording', hint: 'Lets AgentDesk see apps and windows.', action: 'Grant' },
        { name: 'Accessibility', hint: 'Lets AgentDesk click and type.', action: 'Grant' },
      ],
    },
  ],
  Updates: [
    {
      heading: 'AgentDesk updates',
      rows: [
        {
          name: 'What’s new in AgentDesk',
          hint: 'See changes in this version.',
          action: 'Coming soon',
        },
        {
          name: 'Update track',
          hint: 'Choose the release track for the native app.',
          choice: 'Stable',
        },
        {
          name: 'Version 0.1.0 · Web preview',
          hint: 'Web assets update when the server is rebuilt.',
          action: 'Download update',
        },
        {
          name: 'Restart AgentDesk',
          hint: 'Keep agents working until the app can restart.',
          action: 'Restart when idle',
        },
        { name: 'Automatically download updates', hint: 'Download new releases when available.' },
        { name: 'Install updates automatically', hint: 'Install updates when agents are idle.' },
        {
          name: 'Allow updates from server members',
          hint: 'Server owners can manage native app updates.',
        },
      ],
    },
  ],
  'Mobile Connect': [
    {
      heading: 'Connect your phone',
      rows: [
        {
          name: 'Mobile Connect',
          hint: 'Coming soon · Secure device pairing and native mobile clients are unavailable.',
          action: 'Connect',
        },
      ],
    },
  ],
  'Invite friends': [
    {
      heading: 'Your link',
      rows: [
        {
          name: 'Invite friends',
          hint: 'Coming soon · Referral links and account services are not connected.',
          action: 'Copy link',
        },
      ],
    },
    {
      heading: 'Friends',
      rows: [
        {
          name: 'No invitations yet',
          plain: true,
          hint: 'No invitation or referral data is stored.',
        },
      ],
    },
  ],
};
export function hasNativeLayout(name: string) {
  return !!layouts[name];
}
export default function NativeSettings(props: { name: string }) {
  const soon = () =>
    notify(
      'Coming soon · This control requires the native or account service. No action was performed.',
    );
  return (
    <div class="native-settings">
      <p class="native-capability-label">
        Coming soon · Native/account preview. Controls do not change system settings.
      </p>
      <For each={layouts[props.name] || []}>
        {(section) => (
          <>
            <h3 class="settings-section-label">{section.heading}</h3>
            <div class="settings-group">
              <For each={section.rows}>
                {(r) => (
                  <div class="setting-row" aria-disabled="true">
                    <span>
                      <strong>{r.name}</strong>
                      <small>{r.hint}</small>
                    </span>
                    <Show
                      when={r.action || r.choice}
                      fallback={
                        <Show when={!r.plain}>
                          <Toggle label={r.name} disabled value={false} onChange={soon} />
                        </Show>
                      }
                    >
                      <button
                        class={`subtle small ${r.action === 'Grant' ? 'blue-action' : ''}`}
                        onClick={soon}
                      >
                        {r.action || r.choice}
                      </button>
                    </Show>
                  </div>
                )}
              </For>
            </div>
          </>
        )}
      </For>
      <Show when={props.name === 'Agent dock'}>
        <For each={snapshot()?.agents}>
          {(a) => (
            <div class="setting-row">
              <span class="native-agent-row">
                <Avatar hue={a.hue} shape={a.shape} size="var(--size-21px)" />
                {a.name}
              </span>
              <Toggle label={`Native dock ${a.name}`} disabled value={false} onChange={soon} />
            </div>
          )}
        </For>
      </Show>
      <div class="native-boundary">
        <Icon name="circle" size="var(--size-13px)" />
        <span>Coming soon · Native and account controls are not available in this web build.</span>
      </div>
    </div>
  );
}
