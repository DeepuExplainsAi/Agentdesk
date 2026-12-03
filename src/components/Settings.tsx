import { createSignal, For, Show, Switch, Match } from 'solid-js';
import { act, snapshot, notify, command } from '../api';
import Icon, { type IconName } from './Icon';
import { Modal, Toggle, Field, Badge } from './UI';
import { downloadJSON } from './Workflows';
const sections: { name: string; icon: IconName; group: string }[] = [
  { name: 'General', icon: 'sliders', group: 'This computer' },
  { name: 'Appearance', icon: 'sun', group: 'This computer' },
  { name: 'Notifications', icon: 'bell', group: 'This computer' },
  { name: 'Voice', icon: 'voice', group: 'This computer' },
  { name: 'Keyboard', icon: 'command', group: 'This computer' },
  { name: 'App behavior', icon: 'monitor', group: 'This computer' },
  { name: 'Computer Use', icon: 'pointer', group: 'This computer' },
  { name: 'Updates', icon: 'refresh', group: 'This computer' },
  { name: 'Profile', icon: 'users', group: 'Account' },
  { name: 'Billing', icon: 'shield', group: 'Account' },
  { name: 'Invite friends', icon: 'link', group: 'Account' },
  { name: 'Hosted servers', icon: 'globe', group: 'Account' },
];
export default function Settings(props: { onClose: () => void; onPage: (page: any) => void }) {
  const [tab, setTab] = createSignal('General');
  const settings = () => snapshot()!.settings;
  const save = (value: Record<string, unknown>) => void act('settings.update', value);
  const soon = () => notify('Coming soon · This feature requires the native or account service.');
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
    sample.rate = Number(settings()?.speechSpeed || 1);
    speechSynthesis.speak(sample);
  }
  return (
    <Modal title="Settings" onClose={props.onClose} wide>
      <div class="settings-layout">
        <nav aria-label="Settings sections">
          <div class="settings-workspace">
            <span class="workspace-logo">
              a<span>✳</span>
            </span>
            <span>
              {settings()?.workspaceName}
              <small>Local workspace</small>
            </span>
          </div>
          <For each={['This computer', 'Account']}>
            {(group) => (
              <>
                <h3>{group}</h3>
                <For each={sections.filter((s) => s.group === group)}>
                  {(s) => (
                    <button classList={{ active: tab() === s.name }} onClick={() => setTab(s.name)}>
                      <Icon name={s.icon} size={15} />
                      {s.name}
                    </button>
                  )}
                </For>
              </>
            )}
          </For>
          <div class="settings-version">
            AgentDesk <Badge>WEB v0.1</Badge>
            <small>Local-first. Always yours.</small>
          </div>
        </nav>
        <div class="settings-content">
          <header>
            <div class="eyebrow">MAKE YOURSELF AT HOME</div>
            <h2>{tab()}</h2>
            <p>
              {tab() === 'General'
                ? 'Choose how chats work and what AgentDesk shares.'
                : tab() === 'Appearance'
                  ? 'A little more your kind of space.'
                  : tab() === 'Voice'
                    ? 'A more natural way to stay in the conversation.'
                    : tab() === 'Profile'
                      ? 'Manage how you appear in AgentDesk.'
                      : tab() === 'Notifications'
                        ? 'Choose how AgentDesk alerts you.'
                        : tab() === 'Keyboard'
                          ? 'A few shortcuts for the way you work.'
                          : 'Your workspace, your preferences.'}
            </p>
          </header>
          <Switch
            fallback={
              <>
                <div class="settings-coming">
                  <Icon
                    name={sections.find((s) => s.name === tab())?.icon || 'sparkles'}
                    size={28}
                  />
                  <h3>A little more, coming soon.</h3>
                  <p>
                    {tab() === 'Computer Use'
                      ? 'Screen Recording, Accessibility, and full-computer control require the native desktop runtime. No desktop-control process is running.'
                      : tab() === 'App behavior'
                        ? 'Launch at login, keep awake, menu bar, and background execution are native-only features. Keep this server running for routines.'
                        : tab() === 'Hosted servers'
                          ? 'Hosted machines, plan management, and wake-on-request need the hosting service. No server is provisioned.'
                          : tab() === 'Updates'
                            ? 'Web assets update when the server is rebuilt. Native update downloads and automatic restarts are coming soon.'
                            : 'Referral links and account services are coming soon. No referral link has been generated.'}
                  </p>
                  <button class="subtle" onClick={soon}>
                    Coming soon
                    <Icon name="arrow" size={13} />
                  </button>
                </div>
              </>
            }
          >
            <Match when={tab() === 'General'}>
              <h3 class="settings-section-label">Conversations</h3>
              <div class="setting-row">
                <span>
                  <strong>Send shortcut</strong>
                  <small>A little less clicking, a little more flow.</small>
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
                  <small>Keep your workspace in the order that works for you.</small>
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
              {row(
                'Compact message actions',
                'Show actions only when you hover over a message.',
                'compactActions',
              )}
              <div class="setting-row">
                <span>
                  <strong>Show agent steps</strong>
                  <small>Coming soon · Requires provider tool-event support.</small>
                </span>
                <Toggle label="Show agent steps" value={false} disabled onChange={() => {}} />
              </div>
              <h3 class="settings-section-label space">Privacy</h3>
              <div class="setting-row">
                <span>
                  <strong>Link analytics to my account</strong>
                  <small>Not available in this local web build. No telemetry is collected.</small>
                </span>
                <Toggle label="Analytics" value={false} disabled onChange={() => {}} />
              </div>
              <h3 class="settings-section-label space">Your data</h3>
              <div class="setting-row">
                <span>
                  <strong>Export workspace</strong>
                  <small>
                    Conversations, agents, skills, and routines. No vault or provider secrets.
                  </small>
                </span>
                <button
                  class="subtle small"
                  onClick={async () => {
                    const data = await act('workspace.export');
                    if (data) downloadJSON('agentdesk-workspace.json', data);
                  }}
                >
                  <Icon name="download" size={12} />
                  Export JSON
                </button>
              </div>
              <div class="notice">
                <Icon name="shield" size={16} />
                Your data lives in a private folder on the host running AgentDesk. Back up this
                folder to preserve encrypted secrets.
              </div>
            </Match>
            <Match when={tab() === 'Appearance'}>
              <h3 class="settings-section-label">Colors</h3>
              <div class="setting-row">
                <span>
                  <strong>Theme</strong>
                  <small>Easy on the eyes. A little easier to focus.</small>
                </span>
                <Badge>Dark · v1</Badge>
              </div>
              <div class="setting-row">
                <span>
                  <strong>Accent color</strong>
                  <small>A small touch of personality for your workspace.</small>
                </span>
                <div class="accent-swatches">
                  <For each={['#7771f6', '#b28dcf', '#709f96', '#b79868', '#bb8396', '#7293ba']}>
                    {(c) => (
                      <button
                        aria-label={`Use accent ${c}`}
                        aria-pressed={settings()?.accent === c}
                        style={{ background: c }}
                        onClick={() => save({ accent: c })}
                      />
                    )}
                  </For>
                </div>
              </div>
              <div class="setting-row">
                <span>
                  <strong>Your bubbles</strong>
                  <small>Make the conversation feel like you.</small>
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
              <h3 class="settings-section-label space">Language and text</h3>
              <div class="setting-row">
                <span>
                  <strong>Language</strong>
                  <small>More languages are coming soon.</small>
                </span>
                <Badge>English</Badge>
              </div>
              <div class="setting-row">
                <span>
                  <strong>Interface font</strong>
                  <small>Uses your system’s sans-serif font.</small>
                </span>
                <Badge>System default</Badge>
              </div>
            </Match>
            <Match when={tab() === 'Notifications'}>
              {row(
                'Desktop notifications',
                'Enable browser notifications for this workspace.',
                'notifications',
              )}
              {row('Show message preview', 'Include the reply text in browser alerts.', 'preview')}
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
              <div class="notice">
                Browser notifications require permission and an open AgentDesk tab. Native push and
                per-agent notification levels are coming soon.
              </div>
            </Match>
            <Match when={tab() === 'Voice'}>
              <h3 class="settings-section-label">Dictation</h3>
              <div class="voice-model-card">
                <span class="list-icon">
                  <Icon name="mic" size={19} />
                </span>
                <div>
                  <strong>Local speech recognition</strong>
                  <small>Private ONNX dictation · Coming soon</small>
                </div>
                <button class="subtle small" onClick={soon}>
                  Set up
                </button>
              </div>
              <p class="settings-note">
                Native Parakeet / Whisper models aren’t installed in this web build. No voice model
                download or transcription is simulated.
              </p>
              <h3 class="settings-section-label space">
                Spoken replies <Badge>Browser speech</Badge>
              </h3>
              {row(
                'Read replies aloud',
                'Uses your browser and system voices, not local ONNX.',
                'readAloud',
              )}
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
                    <Icon name="volume" size={12} />
                    Listen
                  </button>
                  <button class="subtle small" onClick={() => window.speechSynthesis?.cancel()}>
                    Stop
                  </button>
                </div>
              </div>
              <div class="notice">
                <Icon name="circle" size={14} />
                Some system voices use online services. Browser speech isn’t guaranteed offline.
                Live voice and voice profiles are coming soon.
              </div>
            </Match>
            <Match when={tab() === 'Keyboard'}>
              <For
                each={[
                  ['New agent', 'Ctrl / ⌘ + Shift + A'],
                  ['Search chats', 'Ctrl / ⌘ + K'],
                  ['Open settings', 'Ctrl / ⌘ + ,'],
                  ['Cancel dialog / menu', 'Escape'],
                  ['Send message', 'Enter (configurable)'],
                  ['New line in message', 'Shift + Enter'],
                ]}
              >
                {([label, key]) => (
                  <div class="setting-row">
                    <span>
                      <strong>{label}</strong>
                    </span>
                    <kbd>{key}</kbd>
                  </div>
                )}
              </For>
              <div class="notice">
                Workflow canvas: Ctrl/⌘ Z to undo, Ctrl/⌘ Shift Z to redo, Delete to remove a
                selected node. Shortcut recording is coming soon.
              </div>
            </Match>
            <Match when={tab() === 'Profile'}>
              <div class="profile-settings">
                <span class="profile-bubble">{settings()?.profileName.slice(0, 1)}</span>
                <div>
                  <strong>{settings()?.profileName}</strong>
                  <small>Local workspace owner</small>
                </div>
                <Badge>OWNER</Badge>
              </div>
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
                <Icon name="shield" size={16} />
                This is a local profile, not a cloud account. Sign-in, account sessions, and
                cross-device sync are coming soon.
              </div>
            </Match>
            <Match when={tab() === 'Billing'}>
              <div class="billing-local">
                <Icon name="shield" size={27} />
                <h3>A local place to start.</h3>
                <p>
                  This web build has no active subscription, payment method, invoices, or hosted
                  server plan. Billing is a preview only.
                </p>
                <Badge>NO PAYMENTS PROCESSED</Badge>
                <button
                  class="primary"
                  onClick={() => {
                    props.onPage('Credits');
                    props.onClose();
                  }}
                >
                  View credits preview
                  <Icon name="arrow" size={14} />
                </button>
              </div>
            </Match>
          </Switch>
        </div>
      </div>
    </Modal>
  );
}
