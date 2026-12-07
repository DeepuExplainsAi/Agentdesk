import { createResource, createSignal, createEffect, createMemo, For, Show } from 'solid-js';
import { command, identity, snapshot } from '../api';
import { t } from '../i18n';
import { IconButton } from './UI';
import ModelPicker from './ModelPicker';

type Backup = { provider: string; model: string };
export default function BackupModels(props: { agentId: string }) {
  const scope = createMemo(() => props.agentId);
  const [models, setModels] = createSignal<Backup[]>([]);
  const [picker, setPicker] = createSignal(false);
  const [error, setError] = createSignal('');
  const [loadError, setLoadError] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  createEffect(() => {
    scope();
    setModels([]);
    setError('');
    setLoadError(false);
    setBusy(false);
    setPicker(false);
  });
  const [saved, { refetch }] = createResource(
    () => identity()?.role === 'owner' && props.agentId,
    async (agentId) => {
      try {
        const rows = await command<Backup[]>('provider.agentBackups', { agentId });
        if (scope() === agentId) setLoadError(false);
        return { agentId, models: rows };
      } catch {
        if (scope() === agentId) setLoadError(true);
        return undefined;
      }
    },
  );
  // A resource can retain its previous value during a source change. Never
  // allow that other agent's configuration to become this agent's draft.
  const savedModels = () => {
    const value = saved();
    return !saved.loading && value?.agentId === scope() ? value.models : undefined;
  };
  createEffect(() => {
    const rows = savedModels();
    if (rows) setModels(rows.map((row) => ({ ...row })));
  });
  const move = (index: number, offset: number) => {
    setModels((previous) => {
      const next = previous.slice();
      const target = index + offset;
      if (target < 0 || target >= next.length) return previous;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };
  const compatible = () =>
    (snapshot()?.providers || []).filter(
      (provider) => provider.enabled && provider.kind === 'openai',
    );
  const available = () =>
    compatible()
      .map((provider) => ({
        ...provider,
        models: provider.models.filter(
          (model) => !models().some((row) => row.provider === provider.id && row.model === model),
        ),
      }))
      .filter((provider) => provider.models.length);
  return (
    <section class="form-stack">
      <h2>{t('mc0457b84bd1b')}</h2>
      <p>{t('r16BackupOrder')}</p>
      <Show when={identity()?.role === 'owner'} fallback={<p>{t('m9ca047ba9278')}</p>}>
        <Show when={loadError()}>
          <p role="alert">{t('r14StatusFailed')}</p>
          <button onClick={() => void refetch()}>{t('m942087cc2d41')}</button>
        </Show>
        <ol class="backup-model-list">
          <For each={models()}>
            {(row, index) => (
              <li>
                <span>
                  {snapshot()?.providers.find((provider) => provider.id === row.provider)?.name ||
                    row.provider}{' '}
                  / {row.model}
                </span>
                <IconButton
                  icon="up"
                  label={t('r16BackupUp', { v0: index() + 1 })}
                  disabled={busy() || index() === 0}
                  onClick={() => move(index(), -1)}
                />
                <IconButton
                  icon="down"
                  label={t('r16BackupDown', { v0: index() + 1 })}
                  disabled={busy() || index() === models().length - 1}
                  onClick={() => move(index(), 1)}
                />
                <IconButton
                  icon="close"
                  label={t('r16BackupRemove', { v0: index() + 1 })}
                  disabled={busy()}
                  onClick={() => setModels((rows) => rows.filter((_, i) => i !== index()))}
                />
              </li>
            )}
          </For>
        </ol>
        <Show when={savedModels() && !models().length}>
          <p>{t('r16NoBackups')}</p>
        </Show>
        <Show when={error()}>
          <p role="alert">{error()}</p>
        </Show>
        <button
          disabled={busy() || !savedModels() || models().length >= 5 || !available().length}
          onClick={() => setPicker(true)}
        >
          {t('r16AddBackup')}
        </button>
        <button
          disabled={
            busy() || !savedModels() || JSON.stringify(models()) === JSON.stringify(savedModels())
          }
          onClick={async () => {
            const agentId = scope();
            setBusy(true);
            setError('');
            try {
              await command('provider.backups', { agentId, models: models() });
              if (scope() === agentId) await refetch();
            } catch (error) {
              if (scope() === agentId)
                setError(error instanceof Error ? error.message : t('r16AgentSaveFailed'));
            } finally {
              if (scope() === agentId) setBusy(false);
            }
          }}
        >
          {t('mdd0ae7a5cbcf')}
        </button>
        <Show when={picker()}>
          <ModelPicker
            showEffort={false}
            providers={available()}
            value={{
              provider: available()[0]?.id || '',
              model: available()[0]?.models[0] || '',
              effort: 'default',
            }}
            onClose={() => setPicker(false)}
            onSelect={async ({ provider, model }) => {
              if (models().some((row) => row.provider === provider && row.model === model)) {
                setError(t('r16DuplicateBackup'));
                return false;
              }
              setModels((rows) => [...rows, { provider, model }]);
              setError('');
              return true;
            }}
          />
        </Show>
      </Show>
    </section>
  );
}
