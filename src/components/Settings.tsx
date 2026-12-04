import { browserTone } from '../browser-sound';
import {
  StorageManager,
  Sites,
  UserControls,
  Sessions,
  BrowserProfiles,
  DesktopControls,
} from './WebFeatures';
import LocalPreferences from './LocalPreferences';
import { AccountSettings, Ownership } from './Account';
import LocalSettingsPreview, { hasLocalPreview } from './LocalSettingsPreview';
import { BillingPreview, InviteFriendsPreview } from './AccountPreviews';
import { paletteColor } from '../theme';
import { createSignal, For, Show, Switch, Match } from 'solid-js';
import { act, snapshot, notify, command } from '../api';
import Icon, { type IconName } from './Icon';
import { Toggle, Field, Badge, IconButton, manageDialog } from './UI';
import Providers from './Providers';
import ProfileActivity from './ProfileActivity';
import { Memories, Vault } from './Knowledge';
import Schedule from './Schedule';
import Team from './Team';
import NativeSettings, { hasNativeLayout } from './NativeSettings';
import WorkspaceData from './WorkspaceData';
const sections: { name: string; icon: IconName; group: string }[] = [
  { name: 'General', icon: 'sliders', group: 'Preferences' },
  { name: 'Appearance', icon: 'sun', group: 'Preferences' },
  { name: 'Notifications', icon: 'bell', group: 'Preferences' },
  { name: 'Voice', icon: 'voice', group: 'Preferences' },
  { name: 'Keyboard', icon: 'command', group: 'Preferences' },
  { name: 'Profile', icon: 'users', group: 'Account' },
  { name: 'Billing', icon: 'shield', group: 'Account' },
  { name: 'Invitations', icon: 'link', group: 'Account' },
  { name: 'Mobile Connect', icon: 'monitor', group: 'Account' },
  { name: 'App behavior', icon: 'monitor', group: 'This computer' },
  { name: 'Dynamic Island', icon: 'circle', group: 'This computer' },
  { name: 'Agent dock', icon: 'panel', group: 'This computer' },
  { name: 'Computer Use', icon: 'pointer', group: 'This computer' },
  { name: 'Updates', icon: 'refresh', group: 'This computer' },
];
const localSections: { name: string; icon: IconName; group: string }[] = [
  { name: 'General', icon: 'sliders', group: 'Preferences' },
  { name: 'Providers', icon: 'globe', group: 'Preferences' },
  { name: 'Personality', icon: 'bot', group: 'Preferences' },
  { name: 'Agent defaults', icon: 'bot', group: 'Agents' },
  { name: 'Memory', icon: 'sparkles', group: 'Agents' },
  { name: 'Vault', icon: 'lock', group: 'Agents' },
  { name: 'Browser profiles', icon: 'globe', group: 'Agents' },
  { name: 'Routines', icon: 'calendar', group: 'Agents' },
  { name: 'Sites', icon: 'globe', group: 'Agents' },
  { name: 'Members', icon: 'users', group: 'People' },
  { name: 'Permissions', icon: 'shield', group: 'People' },
  { name: 'Audit log', icon: 'clock', group: 'People' },
  ...['Storage', 'Remote desktop', 'Import', 'Transfer', 'Experimental'].map((name) => ({
    name,
    icon: 'monitor' as IconName,
    group: 'Server',
  })),
];
export default function Settings(props: {
  onClose: () => void;
  onPage: (page: any) => void;
  initialLocal?: boolean;
}) {
  let dialog!: HTMLElement;
  manageDialog(() => dialog, props.onClose);
  const [tab, setTab] = createSignal('General');
  const [local, setLocal] = createSignal(props.initialLocal || false);
  const [query, setQuery] = createSignal('');
  const settings = () => snapshot()?.settings;
  const save = (value: Record<string, unknown>) => void act('settings.update', value);
  const soon = () =>
    notify(
      'Unavailable: this installation has no reviewed native/account service for this action.',
    );
  const row = (label: string, description: string, key: string) => (
    <div class="setting-row">
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <Toggle
        label={label}
        value={!!settings()?.[key]}
        onChange={(value) => save({ [key]: value })}
      />
    </div>
  );
  function listen() {
    if (!('speechSynthesis' in window)) {
      notify('Speech is not supported by this browser.');
      return;
    }
    speechSynthesis.cancel();
    const sample = new SpeechSynthesisUtterance(
      'Hello. This is how your replies will sound. A little clarity, and a little more possibility.',
    );
    sample.voice =
      speechSynthesis.getVoices().find((v) => v.voiceURI === settings()?.speechVoice) || null;
    sample.rate = Number(settings()?.speechSpeed || 1);
    speechSynthesis.speak(sample);
  }
  return (
    <section
      ref={dialog}
      class="settings-page"
      role="dialog"
      aria-label="Settings"
      aria-modal="true"
    >
      <div class="settings-titlebar">
        <IconButton icon="back" label="Back to workspace" onClick={props.onClose} />
        <IconButton icon="close" label="Close dialog" onClick={props.onClose} />
      </div>
      <div class="settings-layout">
        <nav aria-label="Settings sections">
          <h2 class="settings-nav-title">{local() ? '🟠 Local' : 'Your settings'}</h2>
          <label class="settings-search">
            <Icon name="search" size="var(--size-13px)" />
            <input
              placeholder="Search settings…"
              aria-label="Search settings"
              value={query()}
              onInput={(e) => setQuery(e.currentTarget.value)}
            />
          </label>
          <For
            each={
              local()
                ? ['Preferences', 'Agents', 'People', 'Server']
                : ['Preferences', 'Account', 'This computer']
            }
          >
            {(group) => (
              <>
                <Show when={group !== 'Preferences'}>
                  <h3>{group}</h3>
                </Show>
                <For
                  each={(local() ? localSections : sections).filter(
                    (s) =>
                      s.group === group && s.name.toLowerCase().includes(query().toLowerCase()),
                  )}
                >
                  {(s) => (
                    <button classList={{ active: tab() === s.name }} onClick={() => setTab(s.name)}>
                      <Icon name={s.icon} size="var(--size-14px)" />
                      {s.name}
                    </button>
                  )}
                </For>
              </>
            )}
          </For>
          <button
            class="settings-scope"
            onClick={() => {
              setLocal(!local());
              setTab('General');
              setQuery('');
            }}
          >
            <Icon name={local() ? 'users' : 'monitor'} size="var(--size-14px)" />
            {local() ? 'Your settings' : 'Local server settings'}
            <Icon name="right" size="var(--size-12px)" />
          </button>
        </nav>
        <div class="settings-content">
          <header>
            <h2>{tab()}</h2>
          </header>
          <Show when={local()} fallback={<></>}>
            <Switch>
              <Match when={tab() === 'Providers'}>
                <Providers />
              </Match>
              <Match when={tab() === 'Memory'}>
                <Memories />
              </Match>
              <Match when={tab() === 'Vault'}>
                <Vault />
              </Match>
              <Match when={tab() === 'Routines'}>
                <Schedule />
              </Match>
              <Match when={tab() === 'Audit log'}>
                <Ownership auditOnly />
              </Match>
              <Match when={tab() === 'Permissions'}>
                <Ownership />
              </Match>
              <Match when={tab() === 'Members'}>
                <Ownership />
              </Match>
            </Switch>
          </Show>
          <Show
            when={
              !(
                local() &&
                [
                  'Providers',
                  'Memory',
                  'Vault',
                  'Routines',
                  'Members',
                  'Audit log',
                  'Permissions',
                ].includes(tab())
              )
            }
          >
            <Switch
              fallback={
                <>
                  <div class="settings-boundary">
                    <Badge>Coming soon</Badge>
                    <p>
                      {tab()} is not available in this web build. No system, account, or
                      remote-server action has been performed.
                    </p>
                  </div>
                </>
              }
            >
              <Match when={local() && ['Personality', 'Agent defaults'].includes(tab())}>
                <LocalPreferences name={tab()} />
              </Match>
              <Match when={local() && tab() === 'Browser profiles'}>
                <BrowserProfiles />
              </Match>
              <Match when={local() && tab() === 'Sites'}>
                <Sites />
              </Match>
              <Match when={tab() === 'Keyboard'}>
                <UserControls section="shortcuts" />
              </Match>
              <Match when={local() && ['Import', 'Transfer', 'Storage'].includes(tab())}>
                <div class="notice">
                  Use a fresh data directory on the destination and create its owner first. Export
                  excludes credentials and accounts. Reconnect providers after restore. Storage
                  remains on this host; no cloud transfer is performed.
                </div>
                <WorkspaceData />
                <Show when={tab() === 'Storage'}>
                  <StorageManager />
                </Show>
              </Match>
              <Match when={local() && hasLocalPreview(tab())}>
                <LocalSettingsPreview name={tab()} />
              </Match>
              <Match when={!local() && tab() !== 'Invitations' && hasNativeLayout(tab())}>
                <NativeSettings name={tab()} />
              </Match>
              <Match when={tab() === 'General' && !local()}>
                <DesktopControls />
                <h3 class="settings-section-label">Conversations</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Send shortcut</strong>
                      <small>Choose the key that sends a message on this device and browser.</small>
                    </span>
                    <select
                      aria-label="Send shortcut"
                      value={settings()?.sendShortcut}
                      onChange={(e) => save({ sendShortcut: e.currentTarget.value })}
                    >
                      <option value="enter">Enter to send</option>
                      <option value="mod-enter">Ctrl / ⌘ Enter to send</option>
                    </select>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Sort chats</strong>
                      <small>Choose how the sidebar sorts chats on this device.</small>
                    </span>
                    <select
                      aria-label="Sort chats"
                      value={String(settings()?.chatOrder || 'Manual')}
                      onChange={(e) => save({ chatOrder: e.currentTarget.value })}
                    >
                      <option>Manual</option>
                      <option>Recent activity</option>
                    </select>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Show agent steps</strong>
                      <small>Coming soon · Requires provider tool-event support.</small>
                    </span>
                    <Toggle label="Show agent steps" value={false} disabled onChange={() => {}} />
                  </div>
                  {row(
                    'Compact message actions',
                    'Show actions only when you hover over a message.',
                    'compactActions',
                  )}
                  <div class="setting-row">
                    <span>
                      <strong>Open external links in</strong>
                      <small>
                        Links in chats open in your browser. Native link handling is coming soon.
                      </small>
                    </span>
                    <button
                      class="subtle small"
                      disabled
                      title="Unavailable: no reviewed native service, artifact or style catalog is configured"
                    >
                      Default browser
                    </button>
                  </div>{' '}
                </div>
                <h3 class="settings-section-label space">Permissions</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Link analytics to my account</strong>
                      <small>
                        Not available in this local web build. No telemetry is collected.
                      </small>
                    </span>
                    <Toggle label="Analytics" value={false} disabled onChange={() => {}} />
                  </div>
                </div>
                <WorkspaceData />
              </Match>
              <Match when={tab() === 'General' && local()}>
                <h3 class="settings-section-label">Identity</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Server name</strong>
                      <small>Shown in invitations and shared spaces.</small>
                    </span>
                    <input
                      aria-label="Server name"
                      value={settings()?.workspaceName}
                      onChange={(e) => save({ workspaceName: e.currentTarget.value })}
                    />
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Server logo</strong>
                      <small>Shown to everyone who connects.</small>
                    </span>
                    <span class="server-square orange" />
                    <button disabled class="subtle small" aria-label="Change server logo">
                      <Icon name="file" />
                    </button>
                  </div>
                </div>
                <h3 class="settings-section-label space">Connection</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Signal server</strong>
                      <small>
                        Remote members need a separately deployed authenticated relay. No relay or
                        secure pairing protocol is configured.
                      </small>
                    </span>
                    <button
                      class="subtle small"
                      disabled
                      title="Unavailable: no reviewed native service, artifact or style catalog is configured"
                    >
                      Automatic
                    </button>
                  </div>
                </div>
                <h3 class="settings-section-label space">Privacy</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Load remote content in chats</strong>
                      <small>
                        Pictures and other remote content require native controls. Coming soon ·
                        Nothing is loaded automatically.
                      </small>
                    </span>
                    <Toggle label="Load remote content" value={false} disabled onChange={soon} />
                  </div>
                </div>
                <h3 class="settings-section-label space">Server key</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Change the server key</strong>
                      <small>
                        A new identity key for this server. Coming soon · Device pairing and key
                        rotation are not enabled.
                      </small>
                    </span>
                    <button
                      class="subtle small"
                      disabled
                      title="Unavailable: no reviewed native service, artifact or style catalog is configured"
                    >
                      Change key
                    </button>
                  </div>
                </div>
              </Match>
              <Match when={tab() === 'Appearance'}>
                <h3 class="settings-section-label">Colors</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Theme</strong>
                      <small>
                        Light or dark colors. System follows the setting of your device.
                      </small>
                    </span>
                    <Badge>Dark</Badge>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Transparent window</strong>
                      <small>Coming soon · Native window translucency.</small>
                    </span>
                    <Toggle label="Transparent window" disabled value={false} onChange={soon} />
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Logo color</strong>
                      <small>Coming soon · Native dock and taskbar branding.</small>
                    </span>
                    <button
                      class="subtle small"
                      disabled
                      title="Unavailable: no reviewed native service, artifact or style catalog is configured"
                    >
                      Original purple
                    </button>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Chat color</strong>
                      <small>Shown in your message bubbles.</small>
                    </span>
                    <div class="accent-swatches">
                      <For
                        each={[
                          'var(--color-7771f6)',
                          'var(--color-b28dcf)',
                          'var(--color-709f96)',
                          'var(--color-b79868)',
                          'var(--color-bb8396)',
                          'var(--color-7293ba)',
                        ]}
                      >
                        {(c) => (
                          <button
                            aria-label={`Use accent ${c}`}
                            aria-pressed={settings()?.accent === paletteColor(c)}
                            style={{ background: c }}
                            onClick={() => save({ accent: paletteColor(c) })}
                          />
                        )}
                      </For>
                    </div>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Your bubbles</strong>
                      <small>
                        In a channel, your bubbles take the agent’s color. Only you see it.
                      </small>
                    </span>
                    <select
                      aria-label="Your bubbles"
                      value={String(settings()?.bubbleStyle)}
                      onChange={(e) => save({ bubbleStyle: e.currentTarget.value })}
                    >
                      <option>Solid</option>
                      <option>Tint</option>
                      <option>Classic</option>
                    </select>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Chat background</strong>
                      <small>Coming soon · Background and backdrop controls.</small>
                    </span>
                    <button
                      class="subtle small"
                      disabled
                      title="Unavailable: no reviewed native service, artifact or style catalog is configured"
                    >
                      Default
                    </button>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Backdrop</strong>
                      <small>Add a picture, GIF or video behind the chat.</small>
                    </span>
                    <button
                      class="subtle small"
                      disabled
                      title="Unavailable: no reviewed native service, artifact or style catalog is configured"
                    >
                      Upload · Coming soon
                    </button>
                  </div>
                </div>
                <h3 class="settings-section-label space">Language and text</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Language</strong>
                      <small>More languages are coming soon.</small>
                    </span>
                    <Badge>English</Badge>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Interface size</strong>
                      <small>Coming soon · Use your browser zoom for now.</small>
                    </span>
                    <button
                      class="subtle small"
                      disabled
                      title="Unavailable: no reviewed native service, artifact or style catalog is configured"
                    >
                      100%
                    </button>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Interface font</strong>
                      <small>Locally bundled Inter. More fonts are coming soon.</small>
                    </span>
                    <Badge>Inter</Badge>
                  </div>
                </div>
              </Match>
              <Match when={tab() === 'Notifications'}>
                <UserControls section="notifications" />
                <h3 class="settings-section-label">What you hear about</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Local</strong>
                      <small>
                        Browser alerts on this device. Needs me means failed deliveries.
                      </small>
                    </span>
                    <div class="segment">
                      <For
                        each={[
                          ['all', 'All'],
                          ['needs-me', 'Needs me'],
                          ['none', 'Nothing'],
                        ]}
                      >
                        {([value, label]) => (
                          <button
                            classList={{
                              active: (settings()?.notificationLevel || 'all') === value,
                            }}
                            onClick={() => save({ notificationLevel: value })}
                          >
                            {label}
                          </button>
                        )}
                      </For>
                    </div>
                  </div>
                  <For each={snapshot()?.agents}>
                    {(a) => (
                      <div class="setting-row">
                        <span>
                          <strong>{a.name}</strong>
                          <small>Browser notifications for this agent</small>
                        </span>
                        <Toggle
                          label={'Notifications for ' + a.name}
                          value={!a.muted}
                          onChange={(value) =>
                            void act('agent.update', { id: a.id, muted: !value })
                          }
                        />
                      </div>
                    )}
                  </For>
                </div>
                <h3 class="settings-section-label space">This computer</h3>
                <div class="settings-group">
                  {row(
                    'Desktop notifications',
                    'Enable browser notifications for this workspace.',
                    'notifications',
                  )}
                  {row(
                    'Show message preview',
                    'Include the reply text in browser alerts.',
                    'preview',
                  )}
                  <div class="setting-row">
                    <span>
                      <strong>Test notification</strong>
                      <small>Your browser may ask for permission first.</small>
                    </span>
                    <button
                      class="subtle small"
                      onClick={async () => {
                        if (!('Notification' in window)) {
                          notify('Notifications are not supported by this browser.');
                          return;
                        }
                        const permission = await Notification.requestPermission();
                        if (permission === 'granted')
                          new Notification('AgentDesk', { body: 'Notifications are working.' });
                        else notify('Browser notification permission was not granted.');
                      }}
                    >
                      Send test
                    </button>
                  </div>
                  {row(
                    'Browser task sound',
                    'Short local tone when a task finishes; tab must be open and audio unlocked by a gesture.',
                    'browserSound',
                  )}
                  {row(
                    'Browser action sound',
                    'Short local tone for clicked buttons; may be muted by browser autoplay policy.',
                    'actionSound',
                  )}
                  <button
                    onClick={() => {
                      browserTone();
                      notify('Requested local browser tone; autoplay policy may keep it silent.');
                    }}
                  >
                    Test browser sound
                  </button>
                  <div class="notice">
                    Browser notifications require permission and an open tab. The desktop shell
                    supports local native notifications; cross-device push needs an unconfigured
                    relay.
                  </div>
                </div>
              </Match>
              <Match when={tab() === 'Voice'}>
                <h3 class="settings-section-label">Dictation</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Model</strong>
                      <small>Finds the spoken language itself.</small>
                    </span>
                    <button
                      class="subtle small"
                      disabled
                      title="Unavailable: no reviewed native service, artifact or style catalog is configured"
                    >
                      Download · Coming soon
                    </button>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Language</strong>
                      <small>Set a language in a supported native model.</small>
                    </span>
                    <button
                      class="subtle small"
                      disabled
                      title="Unavailable: no reviewed native service, artifact or style catalog is configured"
                    >
                      Automatic
                    </button>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Pause before sending</strong>
                      <small>Time after you stop speaking before a voice reply is sent.</small>
                    </span>
                    <button
                      class="subtle small"
                      disabled
                      title="Unavailable: no reviewed native service, artifact or style catalog is configured"
                    >
                      1.5 s
                    </button>
                  </div>
                </div>
                <h3 class="settings-section-label space">
                  Spoken replies <Badge>Browser speech</Badge>
                </h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>Model</strong>
                      <small>Native offline speech models are coming soon.</small>
                    </span>
                    <select disabled aria-label="Spoken replies model">
                      <option>Browser system voice</option>
                    </select>
                  </div>
                  {row(
                    'Read replies aloud',
                    'Uses your browser and system voices, not local ONNX.',
                    'readAloud',
                  )}
                  <div class="setting-row">
                    <span>
                      <strong>Voice</strong>
                      <small>Choose an available browser/system voice.</small>
                    </span>
                    <select
                      aria-label="Spoken replies voice"
                      value={String(settings()?.speechVoice || '')}
                      onChange={(e) => save({ speechVoice: e.currentTarget.value })}
                    >
                      <option value="">System default</option>
                      <For each={window.speechSynthesis?.getVoices() || []}>
                        {(v) => <option value={v.voiceURI}>{v.name}</option>}
                      </For>
                    </select>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Speed</strong>
                      <small>Find a comfortable pace.</small>
                    </span>
                    <select
                      aria-label="Speech speed"
                      value={String(settings()?.speechSpeed)}
                      onChange={(e) => save({ speechSpeed: e.currentTarget.value })}
                    >
                      <For each={['0.75', '1', '1.25', '1.5', '2']}>
                        {(v) => <option value={v}>{v}×</option>}
                      </For>
                    </select>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>Listen to a sample</strong>
                      <small>Your system’s default voice.</small>
                    </span>
                    <div class="button-pair">
                      <button class="subtle small" onClick={listen}>
                        <Icon name="volume" size="var(--size-12px)" />
                        Listen
                      </button>
                      <button class="subtle small" onClick={() => window.speechSynthesis?.cancel()}>
                        Stop
                      </button>
                    </div>
                  </div>
                  <div class="notice">
                    <Icon name="circle" size="var(--size-14px)" />
                    Some system voices use online services. Browser speech isn’t guaranteed offline.
                    Browser conversation mode is available from the chat composer. Provider-native
                    audio streaming has no reviewed transport.
                  </div>
                </div>
                <h3 class="settings-section-label space">Voice conversation</h3>
                <div class="setting-row">
                  <span>
                    <strong>Push to talk key</strong>
                    <small>
                      Push to talk is available inside the browser voice dialog; no global
                      microphone capture.
                    </small>
                  </span>
                  <button class="subtle small" disabled>
                    Not assigned
                  </button>
                </div>
                <h3 class="settings-section-label space">Live voice</h3>
                <div class="setting-row">
                  <span>
                    <strong>Provider live voice</strong>
                    <small>
                      Unavailable: provider-native realtime audio transport is not configured.
                    </small>
                  </span>
                  <Toggle label="Provider live voice" value={false} disabled onChange={() => {}} />
                </div>
              </Match>
              <Match when={tab() === 'Profile'}>
                <AccountSettings />
                <Sessions />
                <div class="profile-settings">
                  <span class="profile-bubble">{settings()?.profileName.slice(0, 1)}</span>
                  <div>
                    <strong>{settings()?.profileName}</strong>
                    <small>Local workspace owner</small>
                  </div>
                  <Badge>OWNER</Badge>
                </div>
                <ProfileActivity />
                <h3 class="settings-section-label space">Edit local profile</h3>
                <Field label="Your name">
                  <input
                    value={settings()?.profileName}
                    maxlength={80}
                    onChange={(e) =>
                      e.currentTarget.value.trim() && save({ profileName: e.currentTarget.value })
                    }
                  />
                </Field>
                <Field label="Workspace name">
                  <input
                    value={settings()?.workspaceName}
                    maxlength={80}
                    onChange={(e) =>
                      e.currentTarget.value.trim() && save({ workspaceName: e.currentTarget.value })
                    }
                  />
                </Field>
                <div class="notice">
                  <Icon name="shield" size="var(--size-16px)" />
                  This is a local profile, not a cloud account. Local password sign-in and session
                  revocation are available above. Cross-device sync has no relay service.
                </div>
              </Match>
              <Match when={tab() === 'Invitations' && !local()}>
                <InviteFriendsPreview />
              </Match>
              <Match when={tab() === 'Billing'}>
                <BillingPreview
                  onCredits={() => {
                    props.onPage('Credits');
                    props.onClose();
                  }}
                />
              </Match>
            </Switch>
          </Show>
        </div>
      </div>
    </section>
  );
}
