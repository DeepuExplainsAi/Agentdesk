import SurfacePreferences from './SurfacePreferences';
import { t as tr, label } from '../i18n';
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
          action: 'Unavailable',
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
          hint: 'Native mobile pairing is not configured. Use the browser companion and its explicit device grants.',
          action: 'Connect',
        },
      ],
    },
  ],
};
export function hasNativeLayout(name: string) {
  return !!layouts[name];
}
export default function NativeSettings(props: { name: string }) {
  if (props.name === 'Agent dock' || props.name === 'Dynamic Island')
    return (
      <Show when={snapshot()} fallback={<p role="status">{tr('r17WorkspaceLoading')}</p>}>
        <SurfacePreferences island={props.name === 'Dynamic Island'} />
      </Show>
    );
  const soon = () => notify(tr('m3c536e99cb03'));
  return (
    <div class="native-settings">
      <p class="native-capability-label">{tr('m49b7fe06e3c5')}</p>
      <For each={layouts[props.name] || []}>
        {(section) => (
          <>
            <h3 class="settings-section-label">{label(section.heading)}</h3>
            <div class="settings-group">
              <For each={section.rows}>
                {(r) => (
                  <div class="setting-row">
                    <span>
                      <strong>{label(r.name)}</strong>
                      <small>{label(r.hint)}</small>
                    </span>
                    <Show when={!r.plain || r.action || r.choice}>
                      <span class="soon-reason">
                        {tr(r.action === 'Grant' ? 'soonComputerUse' : 'soonNativeShell')}
                      </span>
                    </Show>
                    <Show
                      when={r.action || r.choice}
                      fallback={
                        <Show when={!r.plain}>
                          <Toggle label={label(r.name)} disabled value={false} onChange={soon} />
                        </Show>
                      }
                    >
                      <button
                        class={`subtle small ${r.action === 'Grant' ? 'blue-action' : ''}`}
                        disabled
                        title={tr('m9664a356c36c')}
                      >
                        {label((r.action || r.choice)!)}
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
                <Avatar
                  id={a.id}
                  eyes={a.avatarEyes}
                  finish={a.avatarStyle}
                  hue={a.hue}
                  shape={a.shape}
                  size="var(--size-21px)"
                />
                {a.name}
              </span>
              <span class="soon-reason">{tr('soonNativeShell')}</span>
              <Toggle
                label={tr('m4f1b58c67587', { v0: a.name })}
                disabled
                value={false}
                onChange={soon}
              />
            </div>
          )}
        </For>
      </Show>
      <div class="native-boundary">
        <Icon name="circle" size="var(--size-13px)" />
        <span>{tr('mea3d059e207e')}</span>
      </div>
    </div>
  );
}
