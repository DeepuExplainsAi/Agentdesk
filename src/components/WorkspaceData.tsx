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
  const [excluded, setExcluded] = createSignal<string[]>([]);
  const [selectionReviewed, setSelectionReviewed] = createSignal(true);
  const [reviewNote, setReviewNote] = createSignal('');
  const [transferStep, setTransferStep] = createSignal(0);
  const selection = () =>
    preview()
      ?.items.filter((item) => !excluded().includes(item.collection + ':' + item.id))
      .map(({ collection, id }) => ({ collection, id }));
  return (
    <Show
      when={props.mode !== 'transfer'}
      fallback={
        <section>
          <h3>{tr('mdde8bef78cbb')}</h3>
          <p>{tr('r16TransferBoundary')}</p>
          <ol aria-label={tr('m1aa405f19822')}>
            <For each={['Scan', 'Choose target', 'Transfer']}>
              {(step, index) => (
                <li aria-current={transferStep() === index() ? 'step' : undefined}>
                  <button type="button" onClick={() => setTransferStep(index())}>
                    {index() + 1}. {step}
                    {tr('m43783fcf770a')}
                  </button>
                </li>
              )}
            </For>
          </ol>
          <p role="status">
            {tr('m474a987f3bbe')}
            {transferStep() + 1}
            {tr('m3338dbdc94e7')}
          </p>
          <Show when={transferStep() === 0}>
            <p>{tr('m97e57a7cebfa')}</p>
            <button disabled title={tr('mef48b872171b')}>
              {tr('m3840c3bd00db')}
            </button>
            <p class="soon-reason">{tr('mef48b872171b')}</p>
          </Show>
          <Show when={transferStep() === 1}>
            <label>
              {tr('m789e3f6c7cd1')}
              <select disabled>
                <option value="">{tr('mc738db89c363')}</option>
              </select>
            </label>
          </Show>
          <Show when={transferStep() === 2}>
            <p>{tr('m2298aea0376e')}</p>
            <button disabled title={tr('mc2d02427b87c')}>
              {tr('m2c44e9562ba2')}
            </button>
          </Show>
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
          <p class="soon-reason">{tr('soonConverter')}</p>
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
                setExcluded([]);
                setSelectionReviewed(true);
                setReviewNote('');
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
                  const contents = await file.text();
                  let data: unknown;
                  try {
                    data = JSON.parse(contents);
                  } catch {
                    throw new Error(tr('m44ce6e5c345e'));
                  }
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
                  <label>
                    <input
                      type="checkbox"
                      checked={!excluded().includes(item.collection + ':' + item.id)}
                      disabled={busy()}
                      onChange={(e) => {
                        const key = item.collection + ':' + item.id;
                        setExcluded(
                          e.currentTarget.checked
                            ? excluded().filter((id) => id !== key)
                            : [...excluded(), key],
                        );
                        setSelectionReviewed(false);
                        setReviewNote('');
                      }}
                    />
                    {item.collection}: {item.name} <small>{item.id}</small>
                  </label>
                </li>
              )}
            </For>
          </ul>
          <p>
            {selection()?.length}
            {tr('ma4282e4b2298')}
            {preview()!.items.length}
            {tr('m5b2a5c40916c')}
          </p>
          <button
            disabled={busy()}
            onClick={async () => {
              setBusy(true);
              setError('');
              try {
                // The server verifies the chosen subset and returns its preview; report that result.
                const reviewed = await command<ImportPreview>('workspace.preview', {
                  backup: backup(),
                  selection: excluded().length ? selection() : undefined,
                });
                setSelectionReviewed(true);
                setReviewNote(
                  tr('m3e8a1c5f7d24', {
                    v0: reviewed.items.length,
                    v1: preview()!.items.length,
                  }),
                );
              } catch (e) {
                setError(
                  (e instanceof Error ? e.message : String(e)) +
                    ' — include referenced dependencies and review again.',
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {tr('mf8fa8efc5203')}
          </button>
          <p role="status">{reviewNote()}</p>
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
            disabled={busy() || !selectionReviewed()}
            onClick={async () => {
              if (busy() || !backup() || !selectionReviewed()) return;
              setBusy(true);
              setError('');
              try {
                await command('workspace.restore', {
                  backup: backup(),
                  selection: excluded().length ? selection() : undefined,
                });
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
