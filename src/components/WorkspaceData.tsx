import { createSignal, Show } from 'solid-js';
import { act, notify } from '../api';
import Icon from './Icon';
import { downloadJSON } from './Workflows';
export default function WorkspaceData() {
  const [storage, setStorage] = createSignal<any>();
  return (
    <>
      {' '}
      <h3 class="settings-section-label space">Your data</h3>
      <div class="setting-row">
        <span>
          <strong>Database storage</strong>
          <small>SQLite including its WAL/SHM. Not total host disk usage.</small>
          <Show when={storage()}>
            <small>
              {storage().databaseBytes.toLocaleString()} bytes · {storage().agents} agents ·{' '}
              {storage().messages} messages
            </small>
          </Show>
        </span>
        <button
          class="subtle small"
          onClick={async () => {
            const result = await act('workspace.storage');
            if (result) setStorage(result);
          }}
        >
          Calculate database storage
        </button>
      </div>
      <div class="settings-group">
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
              const data = await act('workspace.backup');
              if (data) downloadJSON('agentdesk-workspace.json', data);
            }}
          >
            <Icon name="download" size="var(--size-12px)" />
            Export JSON
          </button>
        </div>
        <div class="setting-row">
          <span>
            <strong>Restore backup</strong>
            <small>
              Empty workspace only. Auth and secrets are not imported. Running work restores
              stopped.
            </small>
          </span>
          <label class="subtle small">
            Import backup
            <input
              type="file"
              accept="application/json,.json"
              aria-label="Import workspace backup"
              onChange={async (e) => {
                const field = e.currentTarget;
                const file = field.files?.[0];
                if (!file) return;
                if (file.size > 48000000) {
                  notify('Backup exceeds 48 MB limit');
                  return;
                }
                try {
                  const backup = JSON.parse(await file.text());
                  const restored = await act('workspace.restore', { backup });
                  if (restored) notify('Workspace restored');
                } catch {
                  notify('Invalid backup JSON');
                } finally {
                  field.value = '';
                }
              }}
            />
          </label>
        </div>
        <div class="notice">
          <Icon name="shield" size="var(--size-16px)" />
          Your data lives in a private folder on the host running AgentDesk. Back up this folder to
          preserve encrypted secrets.
        </div>
      </div>
    </>
  );
}
