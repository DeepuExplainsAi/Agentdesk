import { createSignal, createResource, createEffect, For, Show } from 'solid-js';
import { act, command, snapshot, identity, notify } from '../api';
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
  const [rows, { refetch }] = createResource(() => command('depth.list'));
  const [name, setName] = createSignal(''),
    [path, setPath] = createSignal(''),
    [args, setArgs] = createSignal('[]'),
    [models, setModels] = createSignal(''),
    [env, setEnv] = createSignal('{}'),
    [versionArgs, setVersionArgs] = createSignal('["--version"]'),
    [modelsArgs, setModelsArgs] = createSignal('["--models"]'),
    [signInArgs, setSignInArgs] = createSignal(''),
    [provider, setProvider] = createSignal(''),
    [keys, setKeys] = createSignal(''),
    [agent, setAgent] = createSignal(''),
    [backups, setBackups] = createSignal('[]'),
    [windowTokens, setWindowTokens] = createSignal(16000),
    [found, setFound] = createSignal<any[]>([]);
  const run = async (c: string, v: unknown = {}) => {
    const result = await act(c, v);
    await refetch();
    return result;
  };
  return (
    <section>
      <h2>Command providers & accounts</h2>
      <p>
        Owner-trusted executables only. JSON lines protocol; no shell strings. Child accounts are
        encrypted; no server credentials inherited. Native vendor protocol adapters are not implied.
      </p>
      <button onClick={() => void refetch()}>Refresh command status</button>
      <Show
        when={owner()}
        fallback={<p>Owner access required to configure processes and accounts.</p>}
      >
        <form
          class="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const r = await run('runner.save', {
                name: name(),
                command: path(),
                args: JSON.parse(args()),
                models: models()
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                env: JSON.parse(env()),
                versionArgs: JSON.parse(versionArgs()),
                modelsArgs: JSON.parse(modelsArgs()),
                ...(signInArgs() ? { signInArgs: JSON.parse(signInArgs()) } : {}),
              });
              if (r) {
                setName('');
                setPath('');
                setEnv('{}');
                notify('Command provider saved');
              }
            } catch {
              notify('Arguments must be a JSON array and environment a JSON object');
            }
          }}
        >
          <Field label="Command provider name">
            <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
          </Field>
          <Field label="Absolute executable path">
            <input required value={path()} onInput={(e) => setPath(e.currentTarget.value)} />
          </Field>
          <Field label="Arguments JSON">
            <input required value={args()} onInput={(e) => setArgs(e.currentTarget.value)} />
          </Field>
          <Field label="Command models (comma separated)">
            <input required value={models()} onInput={(e) => setModels(e.currentTarget.value)} />
          </Field>
          <Field label="Version arguments JSON">
            <input
              required
              value={versionArgs()}
              onInput={(e) => setVersionArgs(e.currentTarget.value)}
            />
          </Field>
          <Field label="Model list arguments JSON">
            <input
              required
              value={modelsArgs()}
              onInput={(e) => setModelsArgs(e.currentTarget.value)}
            />
          </Field>
          <Field label="Optional sign-in arguments JSON">
            <input value={signInArgs()} onInput={(e) => setSignInArgs(e.currentTarget.value)} />
          </Field>
          <Field label="Encrypted child environment JSON">
            <input type="password" value={env()} onInput={(e) => setEnv(e.currentTarget.value)} />
          </Field>
          <button type="submit">Save command provider</button>
        </form>
        <For each={snapshot()?.providers.filter((p) => p.kind === 'cli')}>
          {(p) => (
            <div class="setting-row">
              <span>
                <strong>{p.name}</strong>
                <small>
                  {rows()?.runnerStatus?.find((r: any) => r.id === p.id)?.version || 'Not checked'}
                </small>
              </span>
              <button onClick={() => void run('runner.detect', { id: p.id })}>
                Detect {p.name}
              </button>
              <Show when={p.hasSignIn}>
                <button
                  onClick={async () => {
                    const r = await run('runner.signin', { id: p.id });
                    if (r) notify(r.instructions);
                  }}
                >
                  Sign in to {p.name}
                </button>
              </Show>
              <button disabled title="No verified installer in the host lock file">
                Install/update unavailable
              </button>
            </div>
          )}
        </For>
        <button
          disabled={!rows()?.capabilities?.localProviders}
          title="Local discovery requires AGENTDESK_ALLOW_LOCAL_PROVIDERS=1 on the host"
          onClick={async () => {
            const r = await run('provider.discover');
            if (r) {
              setFound(r.found);
              notify(
                r.found.length ? 'Local servers found' : 'No server responded on default ports',
              );
            }
          }}
        >
          Detect local model servers
        </button>
        <For each={found()}>
          {(p) => (
            <div class="setting-row">
              <span>
                {p.name}: {p.models.join(', ')}
              </span>
              <button onClick={() => void run('provider.save', { ...p, enabled: true })}>
                Connect {p.name}
              </button>
            </div>
          )}
        </For>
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
              notify('Encrypted account pool saved');
            }
          }}
        >
          <Field label="Account pool provider">
            <select
              required
              value={provider()}
              onChange={(e) => setProvider(e.currentTarget.value)}
            >
              <option value="">Choose custom endpoint</option>
              <For
                each={snapshot()?.providers.filter(
                  (p) => p.kind === 'openai' && !p.environmentManaged,
                )}
              >
                {(p) => <option value={p.id}>{p.name}</option>}
              </For>
            </select>
          </Field>
          <Field label="Account keys (one per line)">
            <textarea value={keys()} onInput={(e) => setKeys(e.currentTarget.value)} />
          </Field>
          <button>Save encrypted account pool</button>
        </form>
        <form
          class="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await run('provider.backups', { agentId: agent(), models: JSON.parse(backups()) });
            } catch {
              notify('Use a JSON array of provider/model pairs');
            }
          }}
        >
          <Field label="Failover agent">
            <select required value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
              <option value="">Choose agent</option>
              <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
            </select>
          </Field>
          <Field label="Backup models JSON">
            <textarea value={backups()} onInput={(e) => setBackups(e.currentTarget.value)} />
          </Field>
          <button>Save backup models</button>
        </form>
        <Field label="Agent context window tokens">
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
          Save context window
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
  const [rows, { refetch }] = createResource(() => command('depth.list'));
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
    <Modal title="Agent workspace tools" onClose={props.onClose} wide>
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
              {t}
            </button>
          )}
        </For>
      </nav>
      <Show when={tab() === 'Ask & helpers'}>
        <p>
          Side questions never enter conversation history. Helpers return a separate bounded result.
        </p>
        <form
          class="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await run('agent.question', { agentId: props.agentId, text: text() });
            if (r) setAnswer(r.text);
          }}
        >
          <Field label="Side question or helper task">
            <textarea required value={text()} onInput={(e) => setText(e.currentTarget.value)} />
          </Field>
          <button>Ask side question</button>
          <button
            type="button"
            disabled={!text().trim()}
            onClick={async () => {
              const r = await run('agent.helper', { agentId: props.agentId, text: text() });
              if (r) setAnswer(r.result);
            }}
          >
            Run helper
          </button>
          <button
            type="button"
            onClick={() =>
              void run('runner.resume', {
                agentId: props.agentId,
                conversationId: props.conversationId,
              })
            }
          >
            Resume provider session
          </button>
        </form>
        <Show when={answer()}>
          <article class="message-text">{answer()}</article>
        </Show>
        <For each={rows()?.helpers?.filter((h: any) => h.agentId === props.agentId)}>
          {(h) => (
            <details>
              <summary>
                Helper · {h.status} · {h.text}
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
          <Field label="Describe an agent">
            <textarea required value={text()} onInput={(e) => setText(e.currentTarget.value)} />
          </Field>
          <button>Propose agent</button>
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
                notify('Reviewed agent created');
              }
            }}
          >
            <h3>Review before saving</h3>
            <Field label="Proposed name">
              <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
            </Field>
            <Field label="Proposed instructions">
              <textarea
                required
                value={instructions()}
                onInput={(e) => setInstructions(e.currentTarget.value)}
              />
            </Field>
            <Field label="Avatar hue">
              <input
                type="number"
                min="0"
                max="360"
                value={hue()}
                onInput={(e) => setHue(+e.currentTarget.value)}
              />
            </Field>
            <Field label="Avatar shape">
              <input
                type="number"
                min="0"
                max="11"
                value={shape()}
                onInput={(e) => setShape(+e.currentTarget.value)}
              />
            </Field>
            <p>Suggested skills (not installed): {proposal().skills.join(', ') || 'None'}</p>
            <button>Create reviewed agent</button>
          </form>
        </Show>
        <button
          onClick={async () => {
            const r = await run('agent.portable', { id: props.agentId });
            if (r) downloadJson('agent.json', r);
          }}
        >
          Export this agent
        </button>
        <Field label="Import single agent">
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
          Toggle hidden agent
        </button>
      </Show>
      <Show when={tab() === 'Memory review'}>
        <label class="setting-row">
          <span>
            Propose a background review after completed turns (uses the selected provider)
          </span>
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
        <p>
          Review proposals are never saved to memory or skills automatically. Approving saves the
          visible proposal as a reference-only memory.
        </p>
        <button onClick={() => void run('agent.review', { agentId: props.agentId })}>
          Propose memory review
        </button>
        <For each={rows()?.reviews?.filter((r: any) => r.agentId === props.agentId)}>
          {(r) => (
            <article>
              <p>{r.text}</p>
              <small>{r.status}</small>
              <Show when={r.status === 'pending'}>
                <button onClick={() => void run('review.decide', { id: r.id, approved: true })}>
                  Approve review
                </button>
                <button onClick={() => void run('review.decide', { id: r.id, approved: false })}>
                  Reject review
                </button>
              </Show>
            </article>
          )}
        </For>
      </Show>
      <Show when={tab() === 'Policies & tasks'}>
        <h3>Who this agent may message</h3>
        <p>
          Saving an empty list denies all agent-to-agent messages. No saved policy allows existing
          workspace routing.
        </p>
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
          Save communication policy
        </button>
        <Show when={snapshot()?.channels.some((c) => c.id === props.conversationId)}>
          <h3>Shared task controls</h3>
          <Field label="Delegation or resume prompt">
            <textarea value={text()} onInput={(e) => setText(e.currentTarget.value)} />
          </Field>
          <Field label="Task member">
            <select value={target()} onChange={(e) => setTarget(e.currentTarget.value)}>
              <option value="">Choose member</option>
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
                {action} shared task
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
                Quiet unless changed or failed
              </label>
              <button
                onClick={async () => {
                  const v = await run('routine.options', { id: r.id, token: true });
                  if (v) downloadJson('routine-access.json', v);
                }}
              >
                Rotate calendar/webhook token
              </button>
              <Show
                when={rows()?.routineResults?.find((v: any) => v.id === r.id)?.status === 'error'}
              >
                <button onClick={() => void run('routine.retry', { id: r.id })}>
                  Retry failed routine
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
          <Field label="Workflow to organize">
            <select required value={work()} onChange={(e) => setWork(e.currentTarget.value)}>
              <option value="">Choose workflow</option>
              <For each={snapshot()?.workflows}>
                {(w) => <option value={w.id}>{w.name}</option>}
              </For>
            </select>
          </Field>
          <Field label="Workflow folder">
            <input value={folder()} onInput={(e) => setFolder(e.currentTarget.value)} />
          </Field>
          <button>Save workflow folder</button>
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
              Context compacted · {r.turns} earlier turns · original history retained
            </summary>
            <p>{r.text}</p>
          </details>
        )}
      </For>
      <For
        each={rows()?.runnerEvents?.filter(
          (r: any) =>
            r.conversationId === props.conversationId && ['plan', 'tool'].includes(r.event.type),
        )}
      >
        {(r) => (
          <details open={r.event.type === 'plan'}>
            <summary>
              {r.event.type === 'plan'
                ? 'Live plan'
                : 'Tool event · ' + r.event.name + ' · ' + r.event.status}
            </summary>
            <Show when={r.event.steps} fallback={<p>{r.event.text}</p>}>
              <For each={r.event.steps}>
                {(step: any) => (
                  <p>
                    {step.status} · {step.text}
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
            <summary>Nested helper · {r.status}</summary>
            <p>{r.text}</p>
            <p>{r.result}</p>
          </details>
        )}
      </For>
    </div>
  );
}
