import { For } from 'solid-js';
import { Toggle } from './UI';
const sections: Record<string, { title: string; rows: [string, string, string?][] }[]> = {
  Personality: [
    {
      title: 'Default personality',
      rows: [
        [
          'Server instructions',
          'Coming soon · Shared personality instructions are unavailable.',
          'Edit instructions',
        ],
        ['Response style', 'Default behavior for new agents.', 'Automatic'],
      ],
    },
  ],
  'Agent defaults': [
    {
      title: 'New agents',
      rows: [
        ['Default model', 'Choose a model when creating each agent.', 'Not configured'],
        ['Default instructions', 'Coming soon · Shared defaults are unavailable.', 'Edit'],
        ['Compact replies', 'Coming soon · Default provider preference.'],
      ],
    },
  ],
  'Browser profiles': [
    {
      title: 'Profiles',
      rows: [
        [
          'Agent browsers',
          'Each agent has an isolated, ephemeral browser context.',
          'Managed per agent',
        ],
        [
          'Persistent browser profiles',
          'Coming soon · No host profiles are imported.',
          'Add profile',
        ],
      ],
    },
  ],
  Sites: [
    {
      title: 'Published sites',
      rows: [['No sites yet', 'Coming soon · Site publishing is not connected.', 'New site']],
    },
  ],
  Permissions: [
    {
      title: 'Server access',
      rows: [
        ['Local owner', 'This build does not provide multi-user authorization.', 'Owner only'],
        ['Member permissions', 'Coming soon · No remote members have access controls.', 'Manage'],
        ['Agent permissions', 'Coming soon · Delegated permissions are unavailable.', 'Manage'],
      ],
    },
  ],
  'Audit log': [
    {
      title: 'Server events',
      rows: [
        [
          'No audit service connected',
          'Coming soon · A persistent security audit trail is unavailable.',
          'Export',
        ],
      ],
    },
  ],
  Storage: [
    {
      title: 'Workspace storage',
      rows: [
        ['Local data', 'SQLite and encrypted secrets remain on this host.', 'Managed by host'],
        ['Storage usage', 'Coming soon · Disk accounting is unavailable.', 'Calculate'],
      ],
    },
    {
      title: 'Maintenance',
      rows: [['Clean up storage', 'Coming soon · No files will be removed.', 'Clean up']],
    },
  ],
  'Remote desktop': [
    {
      title: 'Desktop access',
      rows: [
        ['Remote desktop', 'Coming soon · Native display streaming is unavailable.'],
        [
          'System permissions',
          'This web build cannot control your operating system.',
          'Open settings',
        ],
      ],
    },
  ],
  Import: [
    {
      title: 'Import workspace',
      rows: [
        [
          'Choose a backup',
          'Coming soon · Importing arbitrary archives is disabled.',
          'Choose file',
        ],
      ],
    },
  ],
  Transfer: [
    {
      title: 'Move this server',
      rows: [
        [
          'Transfer workspace',
          'Coming soon · Secure device transfer is not connected.',
          'Start transfer',
        ],
      ],
    },
  ],
  Experimental: [
    {
      title: 'Experimental features',
      rows: [
        ['CRM', 'Coming soon · No customer records are stored.'],
        ['Email', 'Coming soon · No IMAP or SMTP account is connected.'],
      ],
    },
  ],
};
export function hasLocalPreview(tab: string) {
  return !!sections[tab];
}
export default function LocalSettingsPreview(props: { name: string }) {
  return (
    <div class="local-settings-preview">
      <For each={sections[props.name] || []}>
        {(section) => (
          <>
            <h3 class="settings-section-label space">{section.title}</h3>
            <div class="settings-group">
              <For each={section.rows}>
                {([name, hint, action]) => (
                  <div class="setting-row">
                    <span>
                      <strong>{name}</strong>
                      <small>{hint}</small>
                    </span>
                    {action ? (
                      <button disabled class="subtle small">
                        {action}
                      </button>
                    ) : (
                      <Toggle label={name} value={false} disabled onChange={() => {}} />
                    )}
                  </div>
                )}
              </For>
            </div>
          </>
        )}
      </For>
      <p class="native-capability-label">
        Coming soon · Preview controls do not modify system or remote-server settings.
      </p>
    </div>
  );
}
