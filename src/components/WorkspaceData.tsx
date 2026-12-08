import { t as tr } from '../i18n';
import { createSignal, Show, For } from 'solid-js';
import { act, notify, command, setSnapshot } from '../api';
import type { Snapshot } from '../../shared/types';
import Icon from './Icon';
import { downloadJSON } from './Workflows';
type ImportPreview = {
  settings: Record<string, unknown>;
  counts: Record<string, number>;
  items: { collection: string; id: string; name: string }[];
};
export default function WorkspaceData(props: { mode?: 'transfer'; onTransfer?: () => void } = {}) {
  const [storage, setStorage] = createSignal<any>();
  const [preview, setPreview] = createSignal<ImportPreview>();
  const [backup, setBackup] = createSignal<unknown>();
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');
  const [applied, setApplied] = createSignal(false);
  return (
    <Show
      when={props.mode !== 'transfer'}
      fallback={
        <section>
          <h3>{tr('mdde8bef78cbb')}</h3>
          <p>{tr('r16TransferBoundary')}</p>
          <button disabled>{tr('mdde8bef78cbb')}</button>
        </section>
      }
    >
      <Show when={error()}>
        <p role="alert">{error()}</p>
      </Show>
      <Show when={applied()}>
        <p role="status">{tr('r16ImportApplied')}</p>
        <button
          disabled={busy()}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              setSnapshot(await command<Snapshot>('workspace.snapshot'));
            } catch (e) {
              setError(e instanceof Error ? e.message : String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {tr('r16ImportRefresh')}
        </button>
      </Show>
      <section class="import-sources">
        <article>
          <h3>{tr('r16ImportLocal')}</h3>
          <p>{tr('r16ImportLocalHelp')}</p>
        </article>
        <article>
          <h3>{tr('r16ImportCloud')}</h3>
          <button disabled>{tr('r16ImportUnavailable')}</button>
        </article>
        <article>
          <h3>{tr('r16ImportInstallation')}</h3>
          <button disabled={!props.onTransfer} onClick={props.onTransfer}>
            {tr('mdde8bef78cbb')}
          </button>
        </article>
      </section>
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
              disabled={busy()}
              type="file"
              accept="application/json,.json"
              aria-label={tr('m2f1fd18583cb')}
              onChange={async (e) => {
                const field = e.currentTarget;
                const file = field.files?.[0];
                if (!file) return;
                setError('');
                setPreview(undefined);
                setBackup(undefined);
                setApplied(false);
                if (file.size > 48000000) {
                  setError(tr('m9c3caf724cdb'));
                  field.value = '';
                  return;
                }
                setBusy(true);
                try {
                  const data = JSON.parse(await file.text());
                  const result = await command<ImportPreview>('workspace.preview', {
                    backup: data,
                  });
                  setBackup(data);
                  setPreview(result);
                } catch (e) {
                  setError(e instanceof Error ? e.message : String(e));
                } finally {
                  field.value = '';
                  setBusy(false);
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
      <Show when={preview()}>
        <section class="import-preview" aria-label={tr('r16ImportReview')}>
          <h3>{tr('r16ImportReview')}</h3>
          <p>{tr('r16ImportReviewHelp')}</p>
          <details open>
            <summary>{tr('m5ebc59145b59')}</summary>
            <dl>
              <For each={Object.entries(preview()!.settings)}>
                {([key, value]) => (
                  <div>
                    <dt>{key}</dt>
                    <dd>{JSON.stringify(value)}</dd>
                  </div>
                )}
              </For>
            </dl>
          </details>
          <dl>
            <For each={Object.entries(preview()!.counts).filter(([, count]) => count > 0)}>
              {([collection, count]) => (
                <div>
                  <dt>{collection}</dt>
                  <dd>{count}</dd>
                </div>
              )}
            </For>
          </dl>
          <ul>
            <For each={preview()!.items}>
              {(item) => (
                <li>
                  {item.collection}: {item.name} <small>{item.id}</small>
                </li>
              )}
            </For>
          </ul>
          <button
            disabled={busy()}
            onClick={() => {
              setPreview(undefined);
              setBackup(undefined);
            }}
          >
            {tr('m19766ed6ccb2')}
          </button>
          <button
            disabled={busy()}
            onClick={async () => {
              if (busy() || !backup()) return;
              setBusy(true);
              setError('');
              try {
                await command('workspace.restore', { backup: backup() });
                setPreview(undefined);
                setBackup(undefined);
                setApplied(true);
                setSnapshot(await command<Snapshot>('workspace.snapshot'));
              } catch (e) {
                setError(e instanceof Error ? e.message : String(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {tr('r16ImportApply')}
          </button>
        </section>
      </Show>
    </Show>
  );
}
