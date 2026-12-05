import { t as tr } from '../i18n';
import { createSignal, Show } from 'solid-js';
import { act, notify, command } from '../api';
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
              {tr('mee7e3972cf6d')}
              {storage().agents}
              {tr('ma5280b1b88ca')} {storage().messages}
              {tr('m6e2fd28d0ba1')}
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
              // Read-only export must not wait behind unrelated live snapshot refreshes.
              try {
                const data = await command('workspace.backup');
                downloadJSON('agentdesk-workspace.json', data);
              } catch (error) {
                notify(error instanceof Error ? error.message : String(error));
              }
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
                  notify(tr('m9c3caf724cdb'));
                  return;
                }
                try {
                  const backup = JSON.parse(await file.text());
                  const restored = await act('workspace.restore', { backup });
                  if (restored) notify(tr('m747478a682a6'));
                } catch {
                  notify(tr('m44ce6e5c345e'));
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
