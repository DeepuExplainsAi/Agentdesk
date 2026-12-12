import MemoryPreferences from './MemoryPreferences';
import { readPalette } from '../../shared/palette';
import { downloadJson } from './Depth';
import { appearance, setAppearance } from '../appearance';
import { AppearanceControls, OperationsPanel, CompanionPanel, MessagingPanel } from './Reach';
import { t as tr, label, language, languageNames } from '../i18n';
import { browserTone } from '../browser-sound';
import {
  StorageManager,
  Sites,
  UserControls,
  Sessions,
  BrowserProfiles,
  DesktopControls,
  DesktopUpdates,
} from './WebFeatures';
import LocalPreferences from './LocalPreferences';
import AnalyticsSettings from './AnalyticsSettings';
import { AccountSettings, Ownership } from './Account';
import LocalSettingsPreview, { hasLocalPreview } from './LocalSettingsPreview';
import { BillingPreview, InviteFriendsPreview } from './AccountPreviews';
import { paletteColor } from '../theme';
import { createSignal, For, Show, Switch, Match, onMount, onCleanup, type JSX } from 'solid-js';
import { act, snapshot, notify, command, identity } from '../api';
import { DiagnosticsPanel } from './Diagnostics';
import Icon, { type IconName } from './Icon';
import { Toggle, Field, Badge, IconButton, manageDialog } from './UI';
import Providers from './Providers';
import ProfileActivity from './ProfileActivity';
import { Memories, Vault } from './Knowledge';
import Schedule from './Schedule';
import Team from './Team';
import NativeSettings, { hasNativeLayout } from './NativeSettings';
import SidebarPromos from './SidebarPromos';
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
  initialTab?: string;
  questionTabs?: JSX.Element;
}) {
  let dialog!: HTMLElement;
  manageDialog(() => dialog, props.onClose);
  const [tab, setTab] = createSignal(props.initialTab || 'General');
  const [local, setLocal] = createSignal(props.initialLocal || false);
  const [query, setQuery] = createSignal('');
  // Batch 25 C3: speech voices load asynchronously; the voice controls follow the installed list.
  const [voices, setVoices] = createSignal<SpeechSynthesisVoice[]>(
      window.speechSynthesis?.getVoices() || [],
    ),
    noVoices = () => voices().length === 0;
  onMount(() => {
    const update = () => setVoices(window.speechSynthesis?.getVoices() || []);
    window.speechSynthesis?.addEventListener('voiceschanged', update);
    onCleanup(() => window.speechSynthesis?.removeEventListener('voiceschanged', update));
  });
  const settings = () => snapshot()?.settings;
  const save = (value: Record<string, unknown>) => void act('settings.update', value);
  const soon = () => notify(tr('m088df83cbdd6'));
  const translatedLabel = label;
  const row = (label: string, description: string, key: string) => (
    <div class="setting-row">
      <span>
        <strong>{translatedLabel(label)}</strong>
        <small>{translatedLabel(description)}</small>
      </span>
      <Toggle
        label={translatedLabel(label)}
        value={!!settings()?.[key]}
        onChange={(value) => save({ [key]: value })}
      />
    </div>
  );
  function listen() {
    if (noVoices()) return;
    if (!('speechSynthesis' in window)) {
      notify(tr('m4377c440a5da'));
      return;
    }
    speechSynthesis.cancel();
    const sample = new SpeechSynthesisUtterance(tr('m1cf125998d7c'));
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
      aria-label={tr('m74a883a037bc')}
      aria-modal="true"
    >
      <div class="settings-titlebar">
        <IconButton icon="back" label={tr('m0f0c0c6e215e')} onClick={props.onClose} />
        {props.questionTabs}
        <IconButton icon="close" label={tr('mc8df66c5fe3f')} onClick={props.onClose} />
      </div>
      <div class="settings-layout">
        <nav aria-label={tr('me26d51d36781')}>
          <h2 class="settings-nav-title">{local() ? tr('m4968aef3d962') : tr('m7760b0238e10')}</h2>
          <label class="settings-search">
            <Icon name="search" size="var(--size-13px)" />
            <input
              placeholder={tr('m57054c5a04be')}
              aria-label={tr('m255b076dd828')}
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
                  <h3>{label(group)}</h3>
                </Show>
                <For
                  each={(local() ? localSections : sections).filter(
                    (s) =>
                      s.group === group &&
                      label(s.name).toLowerCase().includes(query().toLowerCase()),
                  )}
                >
                  {(s) => (
                    <button classList={{ active: tab() === s.name }} onClick={() => setTab(s.name)}>
                      <Icon name={s.icon} size="var(--size-14px)" />
                      {label(s.name)}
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
            {local() ? tr('m7760b0238e10') : tr('m96fa3461d362')}
            <Icon name="right" size="var(--size-12px)" />
          </button>
        </nav>
        <div
          class="settings-content"
          classList={{ 'general-settings': tab() === 'General' }}
          tabindex="0"
          role="region"
          aria-label={label(tab())}
        >
          <header>
            <h2>{label(tab())}</h2>
          </header>
          <Show when={local()} fallback={<></>}>
            <Switch>
              <Match when={tab() === 'Providers'}>
                <Providers />
              </Match>
              <Match when={tab() === 'Memory'}>
                <MemoryPreferences />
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
                <Ownership view="permissions" />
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
                    <Badge>{tr('mca1844969742')}</Badge>
                    <p>
                      {label(tab())}
                      {tr('m71c8c13a635e')}
                    </p>
                  </div>
                </>
              }
            >
              <Match
                when={local() && ['Personality', 'Agent defaults'].includes(tab()) && tab()}
                keyed
              >
                {(name) => <LocalPreferences name={name} />}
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
                <div class="notice">{tr('mc75243c39fd7')}</div>
                <WorkspaceData
                  mode={tab() === 'Transfer' ? 'transfer' : undefined}
                  onTransfer={() => setTab('Transfer')}
                />
                <Show when={tab() === 'Storage'}>
                  <StorageManager />
                </Show>
              </Match>
              <Match when={local() && hasLocalPreview(tab()) && tab()} keyed>
                {(name) => <LocalSettingsPreview name={name} />}
              </Match>
              <Match when={!local() && tab() === 'Updates'}>
                <DesktopUpdates />
              </Match>
              <Match when={!local() && tab() === 'App behavior'}>
                <NativeSettings name="App behavior" />
                <SidebarPromos />
              </Match>
              <Match
                when={!local() && tab() !== 'Invitations' && hasNativeLayout(tab()) && tab()}
                keyed
              >
                {(name) => <NativeSettings name={name} />}
              </Match>
              <Match when={tab() === 'General' && !local()}>
                <AnalyticsSettings />
                <Show when={identity()?.role === 'owner'}>
                  <OperationsPanel />
                  <DiagnosticsPanel />
                  <CompanionPanel />
                  <MessagingPanel />
                </Show>
                <DesktopControls />
                <h3 class="settings-section-label">{tr('m1d432f58690c')}</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m3b35a429cb6e')}</strong>
                      <small>{tr('m3f5334575932')}</small>
                    </span>
                    <select
                      aria-label={tr('m3b35a429cb6e')}
                      value={settings()?.sendShortcut}
                      onChange={(e) => save({ sendShortcut: e.currentTarget.value })}
                    >
                      <option value="enter">{tr('m03c539e810e0')}</option>
                      <option value="mod-enter">{tr('m9cc8ff2b3864')}</option>
                    </select>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('md9bec97bd97c')}</strong>
                      <small>{tr('m106bd4e9f487')}</small>
                    </span>
                    <select
                      aria-label={tr('md9bec97bd97c')}
                      value={String(settings()?.chatOrder || 'Manual')}
                      onChange={(e) => save({ chatOrder: e.currentTarget.value })}
                    >
                      <option value={'Manual'}>{tr('mb0b9fe24ffa9')}</option>
                      <option value={'Recent activity'}>{tr('m6cb44b56336a')}</option>
                    </select>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('mf8f0664855cf')}</strong>
                      <small>{tr('mbd05746d0151')}</small>
                    </span>
                    <Toggle
                      label={tr('mf8f0664855cf')}
                      value={!!settings()?.showSteps}
                      onChange={(value) => save({ showSteps: value })}
                    />
                  </div>
                  {row(
                    'Compact message actions',
                    'Show actions only when you hover over a message.',
                    'compactActions',
                  )}
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m323774b41116')}</strong>
                      <small>{tr('m26a04ed90fdd')}</small>
                      <span class="soon-reason">{tr('soonNativeService')}</span>
                    </span>
                    <button class="subtle small" disabled title={tr('m197575b99d3a')}>
                      {tr('m2b61c9019b37')}
                    </button>
                  </div>{' '}
                </div>
                <h3 class="settings-section-label space">{tr('mabccc78cc93c')}</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('mde15bf40b7cf')}</strong>
                      <small>{tr('ma954e9d43473')}</small>
                      <span class="soon-reason">{tr('soonAccount')}</span>
                    </span>
                    <Toggle
                      label={tr('m94c116ee118a')}
                      value={false}
                      disabled
                      onChange={() => {}}
                    />
                  </div>
                </div>
                <WorkspaceData />
              </Match>
              <Match when={tab() === 'General' && local()}>
                <h3 class="settings-section-label">{tr('m999f23fcd7be')}</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m21babfed6c38')}</strong>
                      <small>{tr('m858482c6d759')}</small>
                    </span>
                    <input
                      aria-label={tr('m21babfed6c38')}
                      value={settings()?.workspaceName}
                      onChange={(e) => save({ workspaceName: e.currentTarget.value })}
                    />
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('mc1a83fb0805f')}</strong>
                      <small>{tr('m755c60b33ce8')}</small>
                      <span class="soon-reason">{tr('soonServerAdmin')}</span>
                    </span>
                    <span class="server-square orange" />
                    <button disabled class="subtle small" aria-label={tr('m262571edc77a')}>
                      <Icon name="file" />
                    </button>
                  </div>
                </div>
                <h3 class="settings-section-label space">{tr('m639a40e82b9a')}</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m2bc6f202e79f')}</strong>
                      <small>{tr('mc7741987fc57')}</small>
                      <span class="soon-reason">{tr('soonServerAdmin')}</span>
                    </span>
                    <button class="subtle small" disabled title={tr('m197575b99d3a')}>
                      {tr('md461a493a375')}
                    </button>
                  </div>
                </div>
                <h3 class="settings-section-label space">{tr('m54a57c3147c4')}</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m52e307d4f7ff')}</strong>
                      <small>{tr('m9a4eba86af20')}</small>
                      <span class="soon-reason">{tr('soonServerAdmin')}</span>
                    </span>
                    <Toggle label={tr('md43ffca501d7')} value={false} disabled onChange={soon} />
                  </div>
                </div>
                <h3 class="settings-section-label space">{tr('mc653cd477710')}</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m6881aadb9167')}</strong>
                      <small>{tr('mb1f6c18dc491')}</small>
                      <span class="soon-reason">{tr('soonServerAdmin')}</span>
                    </span>
                    <button class="subtle small" disabled title={tr('m197575b99d3a')}>
                      {tr('m1bc0f4da5f82')}
                    </button>
                  </div>
                </div>
              </Match>
              <Match when={tab() === 'Appearance'}>
                <AppearanceControls />
                <section class="palette-section" aria-label={tr('r11Palette')}>
                  <h3>{tr('r11Palette')}</h3>
                  <p>{tr('r11PaletteHelp')}</p>
                  <Field label={tr('r11ImportPalette')}>
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={async (e) => {
                        const file = e.currentTarget.files?.[0];
                        e.currentTarget.value = '';
                        if (!file) return;
                        try {
                          if (file.size > 4096) throw Error(tr('r11PaletteInvalid'));
                          setAppearance({ palette: readPalette(await file.text()) });
                        } catch {
                          notify(tr('r11PaletteInvalid'));
                        }
                      }}
                    />
                  </Field>
                  <Show when={appearance().palette}>
                    <p>{appearance().palette?.name}</p>
                    <button
                      onClick={() => downloadJson('workspace-palette.json', appearance().palette)}
                    >
                      {tr('r11ExportPalette')}
                    </button>
                    <button onClick={() => setAppearance({ palette: undefined })}>
                      {tr('r11ResetPalette')}
                    </button>
                  </Show>
                </section>
                <h3 class="settings-section-label">{tr('m88c45d9e526c')}</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('mefb52e7172b7')}</strong>
                      <small>{tr('m7247a1e929d9')}</small>
                    </span>
                    <Badge>{appearance().theme}</Badge>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('md5ca3b5f1115')}</strong>
                      <small>{tr('m995edc735ed2')}</small>
                      <span class="soon-reason">{tr('soonNativeShell')}</span>
                    </span>
                    <Toggle label={tr('md5ca3b5f1115')} disabled value={false} onChange={soon} />
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('mcecae35b7903')}</strong>
                      <small>{tr('m6e9ed6ed1edf')}</small>
                      <span class="soon-reason">{tr('soonNativeService')}</span>
                    </span>
                    <button class="subtle small" disabled title={tr('m197575b99d3a')}>
                      {tr('m58d192c8e88e')}
                    </button>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m3091522d9840')}</strong>
                      <small>{tr('m64dba061238b')}</small>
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
                            aria-label={tr('m1f2a18b8ce27', { v0: c })}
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
                      <strong>{tr('m713289555db2')}</strong>
                      <small>{tr('md0ef84556f14')}</small>
                    </span>
                    <select
                      aria-label={tr('m713289555db2')}
                      value={String(settings()?.bubbleStyle)}
                      onChange={(e) => save({ bubbleStyle: e.currentTarget.value })}
                    >
                      <option value={'Solid'}>{tr('mb8b311b0f273')}</option>
                      <option value={'Tint'}>{tr('m6a822da0d9db')}</option>
                      <option value={'Classic'}>{tr('mae25d6481fc1')}</option>
                    </select>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m7ca06395651e')}</strong>
                      <small>{tr('mac8a0bdd04c4')}</small>
                      <span class="soon-reason">{tr('soonNativeService')}</span>
                    </span>
                    <button class="subtle small" disabled title={tr('m197575b99d3a')}>
                      {tr('m21b111cbfe6e')}
                    </button>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m79ecdd79912a')}</strong>
                      <small>{tr('mf62d45192f66')}</small>
                      <span class="soon-reason">{tr('soonNativeService')}</span>
                    </span>
                    <button class="subtle small" disabled title={tr('m197575b99d3a')}>
                      {tr('ma7ab858dc2c7')}
                    </button>
                  </div>
                </div>
                <h3 class="settings-section-label space">{tr('md07d5544bcfd')}</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('ma4fe65264ef7')}</strong>
                      <small>{tr('m600703ac45c0')}</small>
                    </span>
                    <Badge>{languageNames[language()]}</Badge>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('me0a25caeb6dc')}</strong>
                      <small>{tr('m974c3925f515')}</small>
                    </span>
                    <Badge>{appearance().zoom}%</Badge>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('mad55b73eb9e0')}</strong>
                      <small>{tr('m5232d5815dc7')}</small>
                    </span>
                    <Badge>{tr('mdfdf6039b8f0')}</Badge>
                  </div>
                </div>
              </Match>
              <Match when={tab() === 'Notifications'}>
                <UserControls section="notifications" />
                <h3 class="settings-section-label">{tr('m2aa74ef7372c')}</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m8c31e6e72230')}</strong>
                      <small>{tr('m1be5bbb08059')}</small>
                    </span>
                    <div class="segment">
                      <For
                        each={[
                          ['all', 'All'],
                          ['needs-me', 'Needs me'],
                          ['none', 'Nothing'],
                        ]}
                      >
                        {([value, optionLabel]) => (
                          <button
                            classList={{
                              active: (settings()?.notificationLevel || 'all') === value,
                            }}
                            onClick={() => save({ notificationLevel: value })}
                          >
                            {label(optionLabel)}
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
                          <small>{tr('mfa76697038c1')}</small>
                        </span>
                        <select
                          aria-label={tr('m823c1f7c0e97') + a.name}
                          value={a.muted ? 'none' : a.notificationLevel || 'inherit'}
                          onChange={(e) =>
                            void act('agent.update', {
                              id: a.id,
                              muted: false,
                              notificationLevel: e.currentTarget.value,
                            })
                          }
                        >
                          <option value="inherit">{tr('r11Inherit')}</option>
                          <option value="all">{label('All')}</option>
                          <option value="needs-me">{label('Needs me')}</option>
                          <option value="none">{label('Nothing')}</option>
                        </select>
                      </div>
                    )}
                  </For>
                </div>
                <h3 class="settings-section-label space">{tr('m26f9f95a152f')}</h3>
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
                      <strong>{tr('m16e136a5f46c')}</strong>
                      <small>{tr('mc8d7d8cc76cd')}</small>
                    </span>
                    <button
                      class="subtle small"
                      onClick={async () => {
                        const desktop = (window as any).agentdeskDesktop;
                        if (desktop) {
                          try {
                            await desktop.notify('AgentDesk', tr('r11NotificationTest'));
                          } catch {
                            notify(tr('md2fb2d60b810'));
                          }
                          return;
                        }
                        if (!('Notification' in window)) {
                          notify(tr('md2fb2d60b810'));
                          return;
                        }
                        const permission = await Notification.requestPermission();
                        if (permission === 'granted')
                          new Notification('AgentDesk', { body: tr('r11NotificationTest') });
                        else notify(tr('m5e92856b0aa2'));
                      }}
                    >
                      {tr('m22d7b11d40c9')}
                    </button>
                  </div>
                  <For
                    each={[
                      ['taskSound', 'browserSound', 'Browser task sound'],
                      ['actionTone', 'actionSound', 'Browser action sound'],
                    ]}
                  >
                    {([key, enabled, title]) => (
                      <Field label={label(title)}>
                        <select
                          aria-label={label(title)}
                          value={
                            settings()?.[enabled] ? String(settings()?.[key] || 'classic') : 'off'
                          }
                          onChange={(e) => {
                            save({
                              [key]: e.currentTarget.value,
                              [enabled]: e.currentTarget.value !== 'off',
                            });
                            browserTone(e.currentTarget.value as 'classic' | 'soft' | 'off');
                          }}
                        >
                          <option value="off">{tr('r11SoundOff')}</option>
                          <option value="classic">{tr('r11SoundClassic')}</option>
                          <option value="soft">{tr('r11SoundSoft')}</option>
                        </select>
                      </Field>
                    )}
                  </For>
                  <button disabled title={tr('r11SystemSettingsReason')}>
                    {tr('r11SystemSettings')}
                  </button>
                  <span class="soon-reason">{tr('r11SystemSettingsReason')}</span>
                  <p>{tr('r11SystemSettingsReason')}</p>
                  <button
                    onClick={() => {
                      browserTone();
                      notify(tr('m4b87279abc2a'));
                    }}
                  >
                    {tr('m52f21d064e22')}
                  </button>
                  <div class="notice">{tr('m66ecfd943fcb')}</div>
                </div>
              </Match>
              <Match when={tab() === 'Voice'}>
                <h3 class="settings-section-label">{tr('m25ce1a09ddc1')}</h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m5e2c614c23f0')}</strong>
                      <small>{tr('m41b8838f7f98')}</small>
                      <span class="soon-reason">{tr('soonVoice')}</span>
                    </span>
                    <button class="subtle small" disabled title={tr('m197575b99d3a')}>
                      {tr('m500034103f6a')}
                    </button>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('ma4fe65264ef7')}</strong>
                      <small>{tr('m80f113eac257')}</small>
                      <span class="soon-reason">{tr('soonVoice')}</span>
                    </span>
                    <button class="subtle small" disabled title={tr('m197575b99d3a')}>
                      {tr('md461a493a375')}
                    </button>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m58e742025cdb')}</strong>
                      <small>{tr('mc0f61bcd432e')}</small>
                      <span class="soon-reason">{tr('soonVoice')}</span>
                    </span>
                    <button class="subtle small" disabled title={tr('m197575b99d3a')}>
                      {tr('mb5ddb2fda74d')}
                    </button>
                  </div>
                </div>
                <h3 class="settings-section-label space">
                  {tr('m217aadfaf244')}
                  <Badge>{tr('me056cad25890')}</Badge>
                </h3>
                <div class="settings-group">
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m5e2c614c23f0')}</strong>
                      <small>{tr('m43575fd2381e')}</small>
                      <span class="soon-reason">{tr('soonVoice')}</span>
                    </span>
                    <select disabled aria-label={tr('m5b6c09233aae')}>
                      <option value={'Browser system voice'}>{tr('m19f9636a595c')}</option>
                    </select>
                  </div>
                  {row(
                    'Read replies aloud',
                    'Uses your browser and system voices, not local ONNX.',
                    'readAloud',
                  )}
                  <div class="setting-row">
                    <span>
                      <strong>{tr('m87bf2bc08589')}</strong>
                      <small>{tr('me546a6904963')}</small>
                    </span>
                    <select
                      aria-label={tr('m01475e7d2930')}
                      value={String(settings()?.speechVoice || '')}
                      disabled={noVoices()}
                      onChange={(e) => save({ speechVoice: e.currentTarget.value })}
                    >
                      <option value="">{tr('mb0459211f9f7')}</option>
                      <For each={voices()}>
                        {(v) => <option value={v.voiceURI}>{v.name}</option>}
                      </For>
                    </select>
                    <Show when={noVoices()}>
                      <span class="soon-reason">{tr('c3NoVoices')}</span>
                    </Show>
                  </div>
                  <div class="setting-row">
                    <span>
                      <strong>{tr('mc372fee9b456')}</strong>
                      <small>{tr('m0f45a31eaba8')}</small>
                    </span>
                    <select
                      aria-label={tr('mc6d7d8543688')}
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
                      <strong>{tr('m01facb069117')}</strong>
                      <small>{tr('m69e51bb7c4c4')}</small>
                    </span>
                    <div class="button-pair">
                      <button class="subtle small" disabled={noVoices()} onClick={listen}>
                        <Icon name="volume" size="var(--size-12px)" />
                        {tr('m225d29f6201e')}
                      </button>
                      <button
                        class="subtle small"
                        disabled={noVoices()}
                        onClick={() => window.speechSynthesis?.cancel()}
                      >
                        {tr('mcae7d57bc067')}
                      </button>
                    </div>
                    <Show when={noVoices()}>
                      <span class="soon-reason">{tr('c3NoVoices')}</span>
                    </Show>
                  </div>
                  <div class="notice">
                    <Icon name="circle" size="var(--size-14px)" />
                    {tr('mcb6ac8020e2a')}
                  </div>
                </div>
                <h3 class="settings-section-label space">{tr('m399d0f64b210')}</h3>
                <div class="setting-row">
                  <span>
                    <strong>{tr('m5c54f6de0497')}</strong>
                    <small>{tr('m0a87f5aa17c7')}</small>
                    <span class="soon-reason">{tr('soonVoice')}</span>
                  </span>
                  <button class="subtle small" disabled>
                    {tr('m13075c233611')}
                  </button>
                </div>
                <h3 class="settings-section-label space">{tr('m001931fe8bdd')}</h3>
                <div class="setting-row">
                  <span>
                    <strong>{tr('me11f6e5531a4')}</strong>
                    <small>{tr('mf1e0e274daa5')}</small>
                    <span class="soon-reason">{tr('soonVoice')}</span>
                  </span>
                  <Toggle label={tr('me11f6e5531a4')} value={false} disabled onChange={() => {}} />
                </div>
              </Match>
              <Match when={tab() === 'Profile'}>
                <AccountSettings />
                <Sessions />
                <div class="profile-settings">
                  <span class="profile-bubble">{settings()?.profileName.slice(0, 1)}</span>
                  <div>
                    <strong>{settings()?.profileName}</strong>
                    <small>{tr('mb877fa3a93a2')}</small>
                  </div>
                  <Badge>{tr('m0559aadba9e2')}</Badge>
                </div>
                <ProfileActivity />
                <h3 class="settings-section-label space">{tr('md7e6090a3675')}</h3>
                <Field label={tr('m2c6b2e253c01')}>
                  <input
                    value={settings()?.profileName}
                    maxlength={80}
                    onChange={(e) =>
                      e.currentTarget.value.trim() && save({ profileName: e.currentTarget.value })
                    }
                  />
                </Field>
                <Field label={tr('m9619649d8dc1')}>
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
                  {tr('m5eb68fa291cc')}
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
