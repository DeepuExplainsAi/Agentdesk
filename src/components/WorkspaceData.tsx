import { t as tr } from '../i18n';
import { createSignal, Show } from 'solid-js';
import { act, notify } from '../api';
import Icon from './Icon';
import { downloadJSON } from './Workflows';
export default function WorkspaceData() {
  const [storage, setStorage] = createSignal<any>();
  return (
    <>
      {' '}
      <h3 class="settings-section-label space">{tr('mee5ef73aae18')}</h3>
      <div class="setting-row">
        <span>
          <strong>{tr('m7a33337a4674')}</strong>
          <small>{tr('m00bd06e31fe2')}</small>
          <Show when={storage()}>
            <small>
              {storage().databaseBytes.toLocaleString()}
              {tr('m9ec239356ce9')}
              {storage().agents}
              {tr('m6f04ba2db083')} {storage().messages}
              {tr('mf5cccfb73751')}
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
          {tr('mab03fe533749')}
        </button>
      </div>
      <div class="settings-group">
        <div class="setting-row">
          <span>
            <strong>{tr('mae296513e073')}</strong>
            <small>{tr('m1a4441eafb63')}</small>
          </span>
          <button
            class="subtle small"
            onClick={async () => {
              const data = await act('workspace.backup');
              if (data) downloadJSON('agentdesk-workspace.json', data);
            }}
          >
            <Icon name="download" size="var(--size-12px)" />
            {tr('mff25653ee9e4')}
          </button>
        </div>
        <div class="setting-row">
          <span>
            <strong>{tr('m6da1c554212c')}</strong>
            <small>{tr('m99f4b84d8e76')}</small>
          </span>
          <label class="subtle small">
            {tr('ma4c8f47c4d57')}
            <input
              type="file"
              accept="application/json,.json"
              aria-label={tr('m2f1fd18583cb')}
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
          {tr('mdb72e8f69a8d')}
        </div>
      </div>
    </>
  );
}
