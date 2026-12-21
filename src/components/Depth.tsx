import ChatInsight from './ChatInsight';
import { label as displayLabel } from '../i18n';
import { AdapterManager } from './Reach';
import { t as tr } from '../i18n';
import {
  createSignal,
  createResource,
  createEffect,
  For,
  Show,
  onMount,
  onCleanup,
} from 'solid-js';
import { act, command, snapshot, identity, notify } from '../api';
import { pollingEnabled } from '../net-log';
import { Modal, Field } from './UI';
export const downloadJson = (name: string, data: unknown) =>
  downloadText(name, JSON.stringify(data, null, 2), 'application/json');
export function downloadText(name: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function owner() {
  return identity()?.role === 'owner';
}
export function RunnerManager() {
  const [statusError, setStatusError] = createSignal(false);
  const [refreshCount, setRefreshCount] = createSignal(0);
  let lastStatus: any;
  const [rows, { refetch }] = createResource(async () => {
    try {
      lastStatus = await command('runner.status');
      setStatusError(false);
    } catch {
      setStatusError(true);
    }
    return lastStatus;
  });
  onMount(() => {
    const timer = setInterval(() => {
      if (pollingEnabled()) void refetch();
    }, 2000);
    onCleanup(() => clearInterval(timer));
  });
  const [name, setName] = createSignal(''),
    [path, setPath] = createSignal(''),
    [cwd, setCwd] = createSignal(''),
    [args, setArgs] = createSignal('[]'),
    [models, setModels] = createSignal(''),
    [env, setEnv] = createSignal('{}'),
    [versionArgs, setVersionArgs] = createSignal('["--version"]'),
    [modelsArgs, setModelsArgs] = createSignal('["--models"]'),
    [signInArgs, setSignInArgs] = createSignal(''),
    [persistent, setPersistent] = createSignal(false),
    [provider, setProvider] = createSignal(''),
    [keys, setKeys] = createSignal(''),
    [keysOpen, setKeysOpen] = createSignal(false),
    [agent, setAgent] = createSignal(''),
    [backups, setBackups] = createSignal('[]'),
    [windowTokens, setWindowTokens] = createSignal(16000),
    [found, setFound] = createSignal<any[]>([]),
    [tools, setTools] = createSignal<any[]>([]),
    [reviewOpen, setReviewOpen] = createSignal(false);
  const run = async (c: string, v: unknown = {}) => {
    const result = await act(c, v);
    await refetch();
    return result;
  };
  return (
    <section>
      <AdapterManager />
      <Show when={statusError()}>
        <p role="alert">{tr('r14StatusFailed')}</p>
      </Show>
      <h2>{tr('mfff342ae5834')}</h2>
      <p>{tr('m86dd27d89747')}</p>
      <button
        disabled={rows.loading}
        onClick={async () => {
          await refetch();
          if (!statusError()) setRefreshCount((count) => count + 1);
        }}
      >
        {tr('mf4123fbad150')}
      </button>
      <Show when={refreshCount()}>
        <p role="status">{tr('r16CommandRefreshed', { count: refreshCount() })}</p>
      </Show>
      <Show when={owner()} fallback={<p>{tr('m9ca047ba9278')}</p>}>
        <form
          class="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const r = await run('runner.save', {
                name: name(),
                command: path(),
                ...(cwd() ? { cwd: cwd() } : {}),
                args: JSON.parse(args()),
                models: models()
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                env: JSON.parse(env()),
                versionArgs: JSON.parse(versionArgs()),
                modelsArgs: JSON.parse(modelsArgs()),
                ...(signInArgs() ? { signInArgs: JSON.parse(signInArgs()) } : {}),
                persistent: persistent(),
              });
              if (r) {
                setName('');
                setPath('');
                setCwd('');
                setEnv('{}');
                setPersistent(false);
                notify(tr('ma0eebb320277'));
              }
            } catch {
              notify(tr('m30980f1c1c85'));
            }
          }}
        >
          <Field label={tr('md599465c9333')}>
            <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
          </Field>
          <Field label={tr('mb3c4fef13d5e')}>
            <input required value={path()} onInput={(e) => setPath(e.currentTarget.value)} />
          </Field>
          <Field label={tr('acpWorkingDirectory')}>
            <input value={cwd()} onInput={(e) => setCwd(e.currentTarget.value)} />
          </Field>
          <p class="hint">{tr('acpTrustWarning')}</p>
          <Field label={tr('m72840f4afa89')}>
            <input required value={args()} onInput={(e) => setArgs(e.currentTarget.value)} />
          </Field>
          <Field label={tr('m53f1c3b4c089')}>
            <input required value={models()} onInput={(e) => setModels(e.currentTarget.value)} />
          </Field>
          <Field label={tr('mb77684fb2244')}>
            <input
              required
              value={versionArgs()}
              onInput={(e) => setVersionArgs(e.currentTarget.value)}
            />
          </Field>
          <Field label={tr('mafafc8f703b2')}>
            <input
              required
              value={modelsArgs()}
              onInput={(e) => setModelsArgs(e.currentTarget.value)}
            />
          </Field>
          <Field label={tr('m7d69c367dadb')}>
            <input value={signInArgs()} onInput={(e) => setSignInArgs(e.currentTarget.value)} />
          </Field>
          <Field label={tr('m049eaafa4ea9')}>
            <input type="password" value={env()} onInput={(e) => setEnv(e.currentTarget.value)} />
          </Field>
          <label class="check-row">
            <input
              type="checkbox"
              checked={persistent()}
              onChange={(e) => setPersistent(e.currentTarget.checked)}
            />
            {tr('r19Persistent')}
          </label>
          <button type="submit">{tr('m48a569911d98')}</button>
        </form>
        <For each={snapshot()?.providers.filter((p) => p.kind === 'cli')}>
          {(p) => (
            <div class="setting-row">
              <span>
                <strong>{p.name}</strong>
                <small>
                  {rows()?.runnerStatus?.find((r: any) => r.id === p.id)?.version ||
                    tr('md16948e73a68')}
                  <Show when={rows()?.runnerStatus?.find((r: any) => r.id === p.id)?.state}>
                    {(state) => <span>{tr('r14Runtime' + state())}</span>}
                  </Show>
                </small>
              </span>
              <button onClick={() => void run('runner.detect', { id: p.id })}>
                {tr('m237ec9138ca8')}
                {p.name}
              </button>
              <Show when={p.hasSignIn}>
                <button
                  onClick={async () => {
                    const r = await run('runner.signin', { id: p.id });
                    if (r) notify(r.instructions);
                  }}
                >
                  {tr('mf5e5226a59e9')}
                  {p.name}
                </button>
              </Show>
              <Show when={p.persistent}>
                <span role="status">
                  {(() => {
                    const h = rows()?.processHealth?.find((x: any) => x.key === p.id);
                    if (!h) return tr('r19ProcessIdle');
                    if (h.state === 'ready') return tr('r19ProcessReady');
                    if (h.state === 'restarting')
                      return (
                        tr('r19ProcessRestarting') +
                        ' ' +
                        Math.ceil(Math.max(0, (h.retryAt ?? 0) - Date.now()) / 1000) +
                        's'
                      );
                    if (h.state === 'failed') return tr('r19ProcessFailed');
                    return tr('r19ProcessIdle');
                  })()}
                </span>
              </Show>
              <Show when={rows()?.runnerStatus?.find((r: any) => r.id === p.id)?.leaseHeld}>
                <span role="status">{tr('r19LeaseHeld')}</span>
                <button
                  onClick={() => {
                    if (window.confirm(tr('r19ReleaseLeaseConfirm')))
                      void run('runner.releaseLease', { id: p.id });
                  }}
                >
                  {tr('r19ReleaseLease')}
                </button>
              </Show>
              <Show when={rows()?.runnerStatus?.find((r: any) => r.id === p.id)?.installed}>
                <button
                  onClick={() => {
                    if (window.confirm(tr('r19RemoveConfirm')))
                      void run('runner.uninstall', { id: p.id });
                  }}
                >
                  {tr('r19Remove')}
                </button>
              </Show>
              <button
                disabled={
                  !rows()?.capabilities?.pinnedRunners?.includes(p.id) ||
                  ['downloading', 'finishing'].includes(
                    rows()?.runnerStatus?.find((r: any) => r.id === p.id)?.state,
                  )
                }
                title={
                  rows()?.capabilities?.pinnedRunners?.includes(p.id)
                    ? tr('r14InstallUpdate')
                    : tr('ma9866c7fb5ff')
                }
                onClick={() => void run('runner.install', { id: p.id })}
              >
                {tr(
                  rows()?.capabilities?.pinnedRunners?.includes(p.id)
                    ? 'r14InstallUpdate'
                    : 'mbf747e10dd8b',
                )}
              </button>
            </div>
          )}
        </For>
        <button
          disabled={!rows()?.capabilities?.localProviders}
          title={tr('m735ae532e582')}
          onClick={async () => {
            const r = await run('provider.discover');
            if (r) {
              setFound(r.found);
              setTools(r.tools);
              if (r.found.length || r.tools.length) setReviewOpen(true);
              notify(r.found.length + r.tools.length ? tr('mc1d99ff9459c') : tr('me5d246e24821'));
            }
          }}
        >
          {tr('m3c74271b214c')}
        </button>
        <Show when={reviewOpen()}>
          <Modal
            title={tr('detectReviewTitle')}
            description={tr('detectReviewHint')}
            onClose={() => setReviewOpen(false)}
          >
            <Show
              when={found().length + tools().length}
              fallback={<p class="muted">{tr('detectReviewDone')}</p>}
            >
              <For each={tools()}>
                {(t) => (
                  <div class="setting-row">
                    <span>{t.name}</span>
                    <button
                      onClick={async () => {
                        // adapter.test runs the CLI once and registers it as a provider only when it answers.
                        const r = await run('adapter.test', { id: t.id });
                        if (r) setTools(tools().filter((x) => x.id !== t.id));
                      }}
                    >
                      {tr('m3b887c9884f2')}
                      {t.name}
                    </button>
                  </div>
                )}
              </For>
              <For each={found()}>
                {(p) => (
                  <div class="setting-row">
                    <span>
                      {p.name}: {p.models.join(', ')}
                    </span>
                    <button
                      onClick={async () => {
                        await run('provider.save', { ...p, enabled: true });
                        setFound(found().filter((f) => f.name !== p.name));
                      }}
                    >
                      {tr('m3b887c9884f2')}
                      {p.name}
                    </button>
                  </div>
                )}
              </For>
            </Show>
            <footer class="modal-footer">
              <button type="button" onClick={() => setReviewOpen(false)}>
                {tr('detectReviewClose')}
              </button>
            </footer>
          </Modal>
        </Show>
        <button type="button" onClick={() => setKeysOpen(true)}>{tr('keyEntryOpen')}</button>
        <Show when={keysOpen()}>
          <Modal title={tr('keyEntryTitle')} description={tr('keyEntryHint')} onClose={() => setKeysOpen(false)}>
            <form
              class="form-stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const r = await run('provider.accounts', {
                  id: provider(),
                  keys: keys().split('\n').filter(Boolean),
                });
                if (r) {
                  setKeys('');
                  setKeysOpen(false);
                  notify(tr('m740d273ffd2f'));
                }
              }}
            >
              <Field label={tr('maf4aa77c2988')}>
                <select
                  required
                  value={provider()}
                  onChange={(e) => setProvider(e.currentTarget.value)}
                >
                  <option value="">{tr('m645a5520565e')}</option>
                  <For
                    each={snapshot()?.providers.filter(
                      (p) => p.kind === 'openai' && !p.environmentManaged,
                    )}
                  >
                    {(p) => <option value={p.id}>{p.name}</option>}
                  </For>
                </select>
              </Field>
              <Field label={tr('m05ba996903ec')}>
                <textarea
                  autocomplete="off"
                  spellcheck={false}
                  value={keys()}
                  onInput={(e) => setKeys(e.currentTarget.value)}
                />
              </Field>
              <button>{tr('maf9ec3c645e3')}</button>
            </form>
          </Modal>
        </Show>
        <form
          class="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await run('provider.backups', { agentId: agent(), models: JSON.parse(backups()) });
            } catch {
              notify(tr('m9d8cfb4c42ab'));
            }
          }}
        >
          <Field label={tr('mf80a0c39de5d')}>
            <select required value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
              <option value="">{tr('mf7c0bf69c3cf')}</option>
              <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
            </select>
          </Field>
          <Field label={tr('m294aee12edb2')}>
            <textarea value={backups()} onInput={(e) => setBackups(e.currentTarget.value)} />
          </Field>
          <button>{tr('mc9491976e19b')}</button>
        </form>
        <Field label={tr('m818aab536221')}>
          <input
            type="number"
            min="1024"
            max="1000000"
            value={windowTokens()}
            onInput={(e) => setWindowTokens(+e.currentTarget.value)}
          />
        </Field>
        <button
          disabled={!agent()}
          onClick={() => void run('agent.update', { id: agent(), contextWindow: windowTokens() })}
        >
          {tr('m3a1d0472e458')}
        </button>
      </Show>
    </section>
  );
}
export function AgentDepth(props: {
  agentId: string;
  conversationId: string;
  onClose: () => void;
}) {
  const [tab, setTab] = createSignal('Ask & helpers'),
    [text, setText] = createSignal(''),
    [answer, setAnswer] = createSignal(''),
    [proposal, setProposal] = createSignal<any>(),
    [name, setName] = createSignal(''),
    [instructions, setInstructions] = createSignal(''),
    [hue, setHue] = createSignal(245),
    [shape, setShape] = createSignal(0),
    [target, setTarget] = createSignal(''),
    [policy, setPolicy] = createSignal<string[]>([]),
    [folder, setFolder] = createSignal(''),
    [work, setWork] = createSignal('');
  const [statusError, setStatusError] = createSignal(false);
  let lastStatus: any;
  const [rows, { refetch }] = createResource(async () => {
    try {
      lastStatus = await command('depth.list');
      setStatusError(false);
    } catch {
      setStatusError(true);
    }
    return lastStatus;
  });
  createEffect(() =>
    setPolicy(
      rows()?.communicationPolicies?.find((r: any) => r.id === props.agentId)?.allowed || [],
    ),
  );
  const run = async (c: string, v: unknown) => {
    const r = await act(c, v);
    await refetch();
    return r;
  };
  return (
    <Modal title={tr('m9e7d9555ce80')} onClose={props.onClose} wide>
      <Show when={statusError()}>
        <p role="alert">{tr('r14StatusFailed')}</p>
      </Show>
      <nav class="library-nav">
        <For
          each={[
            'Ask & helpers',
            'Create & transfer',
            'Memory review',
            'Policies & tasks',
            'Routines & workflows',
          ]}
        >
          {(t) => (
            <button aria-pressed={tab() === t} onClick={() => setTab(t)}>
              {displayLabel(t)}
            </button>
          )}
        </For>
      </nav>
      <Show when={tab() === 'Ask & helpers'}>
        <ChatInsight agentId={props.agentId} conversationId={props.conversationId} />
        <form
          class="form-stack"
          onSubmit={async (event) => {
            event.preventDefault();
            const result = await run('agent.helper', { agentId: props.agentId, text: text() });
            if (result) setAnswer(result.result);
          }}
        >
          <Field label={tr('m577741808437')}>
            <textarea
              required
              value={text()}
              onInput={(event) => setText(event.currentTarget.value)}
            />
          </Field>
          <button disabled={!text().trim()}>{tr('m71e12a9b6cf8')}</button>
          <button
            type="button"
            onClick={() =>
              void run('runner.resume', {
                agentId: props.agentId,
                conversationId: props.conversationId,
              })
            }
          >
            {tr('m8ab18299fc15')}
          </button>
        </form>
        <Show when={answer()}>
          <article class="message-text">{answer()}</article>
        </Show>
        <For each={rows()?.helpers?.filter((h: any) => h.agentId === props.agentId)}>
          {(h) => (
            <details>
              <summary>
                {tr('meaeee1e133b8')}
                {displayLabel(h.status)} · {h.text}
              </summary>
              <p>{h.result}</p>
            </details>
          )}
        </For>
      </Show>
      <Show when={tab() === 'Create & transfer'}>
        <form
          class="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await run('agent.propose', { agentId: props.agentId, description: text() });
            if (r) {
              setProposal(r);
              setName(r.name);
              setInstructions(r.instructions);
              setHue(r.hue);
              setShape(r.shape);
            }
          }}
        >
          <Field label={tr('m9f2319df408c')}>
            <textarea required value={text()} onInput={(e) => setText(e.currentTarget.value)} />
          </Field>
          <button>{tr('maeb2dcacf475')}</button>
        </form>
        <Show when={proposal()}>
          <form
            class="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await run('agent.create', {
                name: name(),
                instructions: instructions(),
                hue: hue(),
                shape: shape(),
              });
              if (r) {
                setProposal(undefined);
                notify(tr('mff0c6f027652'));
              }
            }}
          >
            <h3>{tr('m461811edcf3b')}</h3>
            <Field label={tr('mc4b47d952ba5')}>
              <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
            </Field>
            <Field label={tr('m61d40e0c2e07')}>
              <textarea
                required
                value={instructions()}
                onInput={(e) => setInstructions(e.currentTarget.value)}
              />
            </Field>
            <Field label={tr('mc497f12ec453')}>
              <input
                type="number"
                min="0"
                max="360"
                value={hue()}
                onInput={(e) => setHue(+e.currentTarget.value)}
              />
            </Field>
            <Field label={tr('m6be0195fe786')}>
              <input
                type="number"
                min="0"
                max="11"
                value={shape()}
                onInput={(e) => setShape(+e.currentTarget.value)}
              />
            </Field>
            <p>
              {tr('m499b4f59f8b6')}
              {proposal().skills.join(', ') || tr('mdc937b598926')}
            </p>
            <button>{tr('m202646900e4f')}</button>
          </form>
        </Show>
        <button
          onClick={async () => {
            const r = await run('agent.portable', { id: props.agentId });
            if (r) downloadJson('agent.json', r);
          }}
        >
          {tr('m6f7f2dfe8141')}
        </button>
        <Field label={tr('ma4ca9c2919cf')}>
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const input = e.currentTarget;
              try {
                const f = input.files?.[0];
                if (f) {
                  if (f.size > 4000000) throw Error('Agent file exceeds 4MB');
                  await run('agent.import', { bundle: JSON.parse(await f.text()) });
                }
              } catch (e: any) {
                notify(e.message);
              } finally {
                input.value = '';
              }
            }}
          />
        </Field>
        <button
          onClick={() =>
            void run('agent.update', {
              id: props.agentId,
              hidden: !snapshot()?.agents.find((a) => a.id === props.agentId)?.hidden,
            })
          }
        >
          {tr('m7e6572b91154')}
        </button>
      </Show>
      <Show when={tab() === 'Memory review'}>
        <label class="setting-row">
          <span>{tr('m0adbc82a96ee')}</span>
          <input
            type="checkbox"
            checked={snapshot()?.agents.find((a) => a.id === props.agentId)?.reviewAfterTurns}
            onChange={(e) =>
              void run('agent.update', {
                id: props.agentId,
                reviewAfterTurns: e.currentTarget.checked,
              })
            }
          />
        </label>
        <p>{tr('m49846e3f5211')}</p>
        <button onClick={() => void run('agent.review', { agentId: props.agentId })}>
          {tr('m83e9b251a428')}
        </button>
        <For each={rows()?.reviews?.filter((r: any) => r.agentId === props.agentId)}>
          {(r) => (
            <article>
              <p>{r.text}</p>
              <small>{displayLabel(r.status)}</small>
              <Show when={r.status === 'pending'}>
                <button onClick={() => void run('review.decide', { id: r.id, approved: true })}>
                  {tr('m1cf6fb9b5fd3')}
                </button>
                <button onClick={() => void run('review.decide', { id: r.id, approved: false })}>
                  {tr('mae2e6472ce51')}
                </button>
              </Show>
            </article>
          )}
        </For>
      </Show>
      <Show when={tab() === 'Policies & tasks'}>
        <h3>{tr('m38a9c58eff3a')}</h3>
        <p>{tr('m54448c292b00')}</p>
        <For each={snapshot()?.agents.filter((a) => a.id !== props.agentId)}>
          {(a) => (
            <label class="setting-row">
              <span>{a.name}</span>
              <input
                type="checkbox"
                checked={policy().includes(a.id)}
                onChange={(e) =>
                  setPolicy(
                    e.currentTarget.checked
                      ? [...policy(), a.id]
                      : policy().filter((id) => id !== a.id),
                  )
                }
              />
            </label>
          )}
        </For>
        <button
          onClick={() => void run('agent.policy', { agentId: props.agentId, allowed: policy() })}
        >
          {tr('m48d39aba9c86')}
        </button>
        <Show when={snapshot()?.channels.some((c) => c.id === props.conversationId)}>
          <h3>{tr('m797fa684187c')}</h3>
          <Field label={tr('m7a1910af7ff9')}>
            <textarea value={text()} onInput={(e) => setText(e.currentTarget.value)} />
          </Field>
          <Field label={tr('m5f02c44a83d3')}>
            <select value={target()} onChange={(e) => setTarget(e.currentTarget.value)}>
              <option value="">{tr('m94a9d06c15db')}</option>
              <For
                each={snapshot()?.agents.filter((a) =>
                  snapshot()
                    ?.channels.find((c) => c.id === props.conversationId)
                    ?.agentIds.includes(a.id),
                )}
              >
                {(a) => <option value={a.id}>{a.name}</option>}
              </For>
            </select>
          </Field>
          <For each={['stop', 'resume', 'reassign', 'delegate', 'archive', 'restore']}>
            {(action) => (
              <button
                disabled={['reassign', 'delegate'].includes(action) && !target()}
                onClick={() =>
                  void run('channel.control', {
                    id: props.conversationId,
                    action,
                    agentId: target() || undefined,
                    text: text() || undefined,
                  })
                }
              >
                {displayLabel(action)}
                {tr('maaf5fac7422a')}
              </button>
            )}
          </For>
        </Show>
      </Show>
      <Show when={tab() === 'Routines & workflows'}>
        <For each={snapshot()?.routines.filter((r) => r.agentId === props.agentId)}>
          {(r) => (
            <div class="form-stack">
              <h3>{r.name}</h3>
              <label>
                <input
                  type="checkbox"
                  checked={rows()?.routineOptions?.find((o: any) => o.id === r.id)?.quiet}
                  onChange={(e) =>
                    void run('routine.options', { id: r.id, quiet: e.currentTarget.checked })
                  }
                />{' '}
                {tr('m773e406e3b51')}
              </label>
              <button
                onClick={async () => {
                  const v = await run('routine.options', { id: r.id, token: true });
                  if (v) downloadJson('routine-access.json', v);
                }}
              >
                {tr('mb27208234e89')}
              </button>
              <Show
                when={rows()?.routineResults?.find((v: any) => v.id === r.id)?.status === 'error'}
              >
                <button onClick={() => void run('routine.retry', { id: r.id })}>
                  {tr('mc0606a9d0f0b')}
                </button>
              </Show>
            </div>
          )}
        </For>
        <form
          class="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void run('workflow.folder', { id: work(), folder: folder() });
          }}
        >
          <Field label={tr('mf7194a7ebbea')}>
            <select required value={work()} onChange={(e) => setWork(e.currentTarget.value)}>
              <option value="">{tr('m6d053cddca2b')}</option>
              <For each={snapshot()?.workflows}>
                {(w) => <option value={w.id}>{w.name}</option>}
              </For>
            </select>
          </Field>
          <Field label={tr('ma9de3ff9a36a')}>
            <input value={folder()} onInput={(e) => setFolder(e.currentTarget.value)} />
          </Field>
          <button>{tr('m2200fce8b16a')}</button>
        </form>
      </Show>
    </Modal>
  );
}
export function ActivityCards(props: { agentId: string; conversationId: string }) {
  const [rows] = createResource(
    () =>
      [
        snapshot()?.messages.at(-1)?.text.length,
        snapshot()
          ?.deliveries.map((d) => d.status)
          .join(),
      ].join(':'),
    () =>
      ['owner', 'admin'].includes(identity()?.role || '')
        ? command('depth.list')
        : Promise.resolve({}),
  );
  return (
    <div class="depth-activity">
      <For
        each={rows()?.compactions?.filter((r: any) => r.conversationId === props.conversationId)}
      >
        {(r) => (
          <details>
            <summary>
              {tr('m8a1cd4ebc5b6')}
              {r.turns}
              {tr('m89df9eff4239')}
            </summary>
            <p>{r.text}</p>
          </details>
        )}
      </For>
      <For
        each={rows()?.runnerEvents?.filter(
          (r: any) =>
            r.conversationId === props.conversationId &&
            (r.event.type === 'usage' ||
              (snapshot()?.settings.showSteps && ['plan', 'tool', 'raw'].includes(r.event.type))),
        )}
      >
        {(r) => (
          <details open={r.event.type === 'plan'}>
            <summary>
              {r.event.type === 'plan'
                ? tr('m75f7d99a83ef')
                : r.event.type === 'raw'
                  ? tr('m31c888bb34f9')
                  : r.event.type === 'usage'
                    ? tr('m54ce3745e3f3')
                    : tr('m9b30d605c2ba') + r.event.name + ' · ' + r.event.status}
            </summary>
            <Show
              when={r.event.steps}
              fallback={<pre>{r.event.text || JSON.stringify(r.event.usage)}</pre>}
            >
              <For each={r.event.steps}>
                {(step: any) => (
                  <p>
                    {displayLabel(step.status)} · {step.text}
                  </p>
                )}
              </For>
            </Show>
          </details>
        )}
      </For>
      <For each={rows()?.helpers?.filter((r: any) => r.agentId === props.agentId)}>
        {(r) => (
          <details>
            <summary>
              {tr('m02bb16cd3242')}
              {displayLabel(r.status)}
            </summary>
            <p>{r.text}</p>
            <p>{r.result}</p>
          </details>
        )}
      </For>
    </div>
  );
}
