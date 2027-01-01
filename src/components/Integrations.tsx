import { label as displayLabel } from '../i18n';
import { t as tr } from '../i18n';
import { createSignal, For, Show, onMount } from 'solid-js';
import { command, identity, notify, snapshot } from '../api';
import { Modal, Field } from './UI';
export function McpSettings() {
  const [accountsOpen, setAccountsOpen] = createSignal(false),
    [agentId, setAgentId] = createSignal(''),
    [accountId, setAccountId] = createSignal('');
  const [data, setData] = createSignal<any>({ servers: [], approvals: [] });
  const [probe, setProbe] = createSignal<any[] | undefined>();
  // Batch 24o item 3: the names a failed call's server reports, shown on that call's row.
  const [rowTest, setRowTest] = createSignal<{ id: string; tools?: any[] } | undefined>();
  const [name, setName] = createSignal(''),
    [executable, setExecutable] = createSignal(''),
    [args, setArgs] = createSignal('[]');
  const [tools, setTools] = createSignal<any>();
  const scrolledTo = new Set<string>();
  const [refreshNote, setRefreshNote] = createSignal('');
  const [argumentsJson, setArgumentsJson] = createSignal('{}');
  // Batch 24o item 3: a failed call still changes the approval (to failed), so the list reloads on error too.
  const run = async (name: string, input: any = {}) => {
    let result: any;
    try {
      result = await command(name, input);
    } catch (e: any) {
      notify(e.message);
    }
    try {
      setData(await command('mcp.servers'));
    } catch {
      /* The list keeps its last state if the reload itself fails. */
    }
    return result;
  };
  onMount(() => {
    if (identity()?.role === 'owner') void run('mcp.servers');
  });
  return (
    <section>
      <h2>{tr('mc1fb2c70bbd8')}</h2>
      <button onClick={() => setAccountsOpen(true)}>{tr('m6a8a39ed96ef')}</button>
      <Show when={accountsOpen()}>
        <Modal title={tr('m6a8a39ed96ef')} onClose={() => setAccountsOpen(false)} wide>
          <McpAccounts />
        </Modal>
      </Show>
      <Show when={identity()?.role === 'owner'} fallback={<p>{tr('mf7f62e2e0579')}</p>}>
        <div class="notice">{tr('m1b3f26ddc8b6')}</div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const value = JSON.parse(args());
              if (
                await run('mcp.save', {
                  name: name(),
                  executable: executable(),
                  args: value,
                  enabled: true,
                })
              ) {
                setName('');
                setExecutable('');
                setArgs('[]');
              }
            } catch {
              notify(tr('ma333d1b98d7c'));
            }
          }}
        >
          <label>
            {tr('m6db85c187496')}
            <input
              required
              maxlength="80"
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </label>
          <label>
            {tr('mb3c4fef13d5e')}
            <input
              required
              value={executable()}
              onInput={(e) => setExecutable(e.currentTarget.value)}
            />
          </label>
          <label>
            {tr('m9ae6402c53e1')}
            <textarea value={args()} onInput={(e) => setArgs(e.currentTarget.value)} />
          </label>
          <button
            type="button"
            class="subtle"
            onClick={async () => {
              setProbe(undefined);
              // The server rejects an empty path (HTTP 400); say so here and send nothing.
              if (!executable().trim()) {
                notify(tr('m5f1c9a2e7b38'));
                return;
              }
              let parsed: unknown;
              try {
                parsed = JSON.parse(args());
              } catch {
                notify(tr('ma333d1b98d7c'));
                return;
              }
              const result = await run('mcp.probe', { executable: executable(), args: parsed });
              if (result) setProbe(result.tools);
            }}
          >
            {tr('r24oProbeAction')}
          </button>
          <Show when={probe()}>
            <div class="settings-group" role="status">
              <Show when={probe()!.length} fallback={<p>{tr('r24oProbeNone')}</p>}>
                <p>{tr('r24oProbeFound')}</p>
                <ul>
                  <For each={probe()}>
                    {(t: any) => (
                      <li>
                        <strong>{t.name}</strong>
                        {t.description ? ' · ' + t.description : ''}
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            </div>
          </Show>
          <button class="primary" disabled={!name().trim() || !executable().trim()}>
            {tr('m0e3e58f90d67')}
          </button>
          <Show when={!name().trim() || !executable().trim()}>
            <span class="soon-reason">{tr('c3NeedMcpFields')}</span>
          </Show>
        </form>
        <For each={data().servers}>
          {(server: any) => (
            <div class="settings-group">
              <h3>{server.name}</h3>
              <p>
                {server.executable} · {server.enabled ? tr('m92c1cdfdf4cb') : tr('m75081b593d15')}
              </p>
              <button
                class="subtle"
                onClick={async () => {
                  const result = await run('mcp.tools', { id: server.id });
                  if (result) setTools({ ...result, serverId: server.id });
                }}
              >
                {tr('maa9687601599')}
                {server.name}
              </button>
              <button
                class="subtle"
                onClick={() => void run('mcp.save', { ...server, enabled: !server.enabled })}
              >
                {server.enabled ? tr('mb7e3e4aa4257') : tr('m5342e09f2729')} {server.name}
              </button>
              <button class="subtle" onClick={() => void run('mcp.delete', { id: server.id })}>
                {tr('m5948954e3b49')}
                {server.name}
              </button>
            </div>
          )}
        </For>
        <Show when={tools()}>
          <Field label={tr('m19b56d514ed2')}>
            <select value={agentId()} onChange={(e) => setAgentId(e.currentTarget.value)}>
              <option value="">{tr('md7b66f6f66eb')}</option>
              <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
            </select>
          </Field>
          <Field label={tr('m87066278a449')}>
            <select value={accountId()} onChange={(e) => setAccountId(e.currentTarget.value)}>
              <option value="">{tr('m79eb5c21a49f')}</option>
              <For each={data().accounts?.filter((a: any) => a.serverId === tools()?.serverId)}>
                {(a: any) => <option value={a.id}>{a.name}</option>}
              </For>
            </select>
          </Field>
          <label>
            {tr('mc30b653a8722')}
            <textarea
              value={argumentsJson()}
              onInput={(e) => setArgumentsJson(e.currentTarget.value)}
            />
          </label>
          <For each={tools()?.tools}>
            {(tool: any) => (
              <div class="settings-group">
                <strong>{tool.name}</strong>
                <p>{tool.description}</p>
                <pre>{JSON.stringify(tool.inputSchema)}</pre>
                <button
                  class="subtle"
                  onClick={async () => {
                    try {
                      await run('mcp.request', {
                        id: tools().serverId,
                        agentId: agentId() || undefined,
                        accountId: accountId() || undefined,
                        tool: tool.name,
                        args: JSON.parse(argumentsJson()),
                      });
                    } catch {
                      notify(tr('m3c595aa80b3a'));
                    }
                  }}
                >
                  {tr('m714cd6e94251')}
                  {tool.name}
                </button>
              </div>
            )}
          </For>
        </Show>
        <h3>{tr('m6b6b1a3c31c0')}</h3>
        <button
          class="subtle"
          onClick={async () => {
            if (await run('mcp.servers')) setRefreshNote(tr('c3UpToDate'));
          }}
        >
          {tr('md66482e26660')}
        </button>
        <span role="status">{refreshNote()}</span>
        <For each={data().approvals}>
          {(request: any) => (
            <div
              class="settings-group"
              ref={(el) => {
                // Batch 25 Part A: a failed row is scrolled into view once on arrival, so its sentence and
                // action sit clear of the bottom toast. The row stays in the list; nothing hides it.
                if (request.status !== 'failed' || scrolledTo.has(request.id)) return;
                scrolledTo.add(request.id);
                requestAnimationFrame(() => el.scrollIntoView({ block: 'end', behavior: 'auto' }));
              }}
            >
              <strong>
                {request.tool} · {displayLabel(request.status)}
              </strong>
              <pre>{JSON.stringify(request.args, null, 2)}</pre>
              <Show when={request.status === 'pending'}>
                <Show when={request.agentId}>
                  <button
                    onClick={() =>
                      void run('mcp.decide', { id: request.id, approved: true, always: true })
                    }
                  >
                    {tr('m0e4dc252c0c7')}
                    {request.tool}
                    {tr('m97067b99d3ba')}
                  </button>
                </Show>
                <button
                  class="primary"
                  onClick={() => void run('mcp.decide', { id: request.id, approved: true })}
                >
                  {tr('mcb4b2563545a')}
                  {request.tool}
                </button>
                <button
                  class="subtle"
                  onClick={() => void run('mcp.decide', { id: request.id, approved: false })}
                >
                  {tr('mb5e942cd53a3')}
                  {request.tool}
                </button>
              </Show>
              <Show when={request.result || request.error}>
                <pre>{request.error || JSON.stringify(request.result, null, 2)}</pre>
              </Show>
              <Show when={request.trace}>
                <p role="status">{request.trace}</p>
              </Show>
              <Show when={request.status === 'failed'}>
                <button
                  class="subtle"
                  onClick={async () => {
                    const result = await run('mcp.tools', { id: request.serverId });
                    if (result) setRowTest({ id: request.id, tools: result.tools });
                  }}
                >
                  {tr('r24oTestServer')}
                </button>
                <Show when={rowTest()?.id === request.id}>
                  <div role="status">
                    <Show when={rowTest()!.tools?.length} fallback={<p>{tr('r24oProbeNone')}</p>}>
                      <p>{tr('r24oProbeFound')}</p>
                      <ul>
                        <For each={rowTest()!.tools}>
                          {(t: any) => (
                            <li>
                              <strong>{t.name}</strong>
                            </li>
                          )}
                        </For>
                      </ul>
                    </Show>
                  </div>
                </Show>
              </Show>
            </div>
          )}
        </For>
      </Show>
    </section>
  );
}
export function WorkflowTriggerSettings(props: { id: string; onClose: () => void }) {
  const [cron, setCron] = createSignal('0 9 * * *'),
    [timezone, setTimezone] = createSignal('UTC'),
    [credential, setCredential] = createSignal(''),
    [rows, setRows] = createSignal<any[]>([]);
  const load = async () => {
    try {
      setRows((await command<any[]>('workflow.triggers')).filter((r) => r.workflowId === props.id));
    } catch (e: any) {
      notify(e.message);
    }
  };
  onMount(load);
  const save = async (kind: 'webhook' | 'schedule', enabled: boolean) => {
    try {
      const result = await command('workflow.trigger', {
        id: props.id,
        kind,
        enabled,
        cron: cron(),
        timezone: timezone(),
      });
      if (result.secret)
        setCredential(
          `${location.origin}${result.path}\nX-Webhook-Token: ${result.secret}\nJSON: {"requestId":"unique-event-id"}`,
        );
      await load();
      notify(enabled ? tr('m28586f2e8d61') : tr('m9bbdeab0e913'));
    } catch (e: any) {
      notify(e.message);
    }
  };
  return (
    <Modal title={tr('me629a7620cef')} onClose={props.onClose}>
      <p>{tr('m1c82ea395078')}</p>
      <label>
        {tr('m9e6e7de6b9d6')}
        <input value={cron()} onInput={(e) => setCron(e.currentTarget.value)} required />
      </label>
      <label>
        {tr('m37cf56eb09b5')}
        <input value={timezone()} onInput={(e) => setTimezone(e.currentTarget.value)} required />
      </label>
      <div class="modal-actions">
        <button class="primary" onClick={() => void save('schedule', true)}>
          {tr('mb2d9e82298cf')}
        </button>
        <button class="subtle" onClick={() => void save('schedule', false)}>
          {tr('m514c1707c58b')}
        </button>
      </div>
      <div class="modal-actions">
        <button class="primary" onClick={() => void save('webhook', true)}>
          {tr('m9de2e40dbfa9')}
        </button>
        <button class="subtle" onClick={() => void save('webhook', false)}>
          {tr('m394419a46250')}
        </button>
      </div>
      <Show when={credential()}>
        <label>
          {tr('me93d11d49d1e')}
          <textarea readonly value={credential()} />
        </label>
      </Show>
      <For each={rows()}>
        {(r) => (
          <p>
            {r.kind} · {r.enabled ? tr('m92c1cdfdf4cb') : tr('m75081b593d15')}{' '}
            {r.nextRun ? new Date(r.nextRun).toLocaleString() : ''} {r.lastError || ''}
          </p>
        )}
      </For>
    </Modal>
  );
}

function McpAccounts() {
  const [data, setData] = createSignal<any>({ servers: [], accounts: [], grants: [] }),
    [server, setServer] = createSignal(''),
    [agent, setAgent] = createSignal(''),
    [tools, setTools] = createSignal(''),
    [name, setName] = createSignal(''),
    [authorize, setAuthorize] = createSignal(''),
    [token, setToken] = createSignal(''),
    [client, setClient] = createSignal(''),
    [redirect, setRedirect] = createSignal(''),
    [flow, setFlow] = createSignal<any>(),
    [code, setCode] = createSignal('');
  const run = async (c: string, v: unknown = {}) => {
    try {
      const r = await command(c, v);
      setData(await command('mcp.servers'));
      return r;
    } catch (e: any) {
      notify(e.message);
    }
  };
  onMount(() => {
    void run('mcp.servers');
  });
  return (
    <section>
      <p>{tr('m6d38d834be4a')}</p>
      <Field label={tr('mc348debb4684')}>
        <select required value={server()} onChange={(e) => setServer(e.currentTarget.value)}>
          <option value="">{tr('m389e87e83148')}</option>
          <For each={data().servers}>{(s: any) => <option value={s.id}>{s.name}</option>}</For>
        </select>
      </Field>
      <form
        class="form-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!server()) return notify(tr('m89d099e88aef'));
          void run('mcp.grant', {
            serverId: server(),
            agentId: agent(),
            tools: tools()
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          });
        }}
      >
        <Field label={tr('m53fabd84d0a4')}>
          <select required value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">{tr('mf7c0bf69c3cf')}</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label={tr('m08f79606b092')}>
          <input value={tools()} onInput={(e) => setTools(e.currentTarget.value)} />
        </Field>
        <button>{tr('m79100a3e4237')}</button>
      </form>
      <Field label={tr('r14Member')}>
        <select
          aria-label={tr('r14AccountTarget')}
          value={
            data().targets?.find(
              (target: any) => target.serverId === server() && target.agentId === agent(),
            )?.accountId || ''
          }
          onChange={(e) => {
            if (server() && agent())
              void run('mcp.target', {
                serverId: server(),
                agentId: agent(),
                accountId: e.currentTarget.value || undefined,
              });
          }}
        >
          <option value="">{tr('r14ChooseAccount')}</option>
          <For each={data().accounts?.filter((a: any) => a.serverId === server())}>
            {(a: any) => <option value={a.id}>{a.name}</option>}
          </For>
        </select>
      </Field>
      <For each={data().grants}>
        {(g: any) => (
          <div class="setting-row">
            <span>
              {snapshot()?.agents.find((a) => a.id === g.agentId)?.name} ·{' '}
              {g.tools.join(', ') || tr('mef677f59f01b')}
            </span>
            <button
              onClick={() =>
                void run('mcp.grant', { serverId: g.serverId, agentId: g.agentId, tools: [] })
              }
            >
              {tr('mfde10f347bb6')}
            </button>
            <button
              onClick={() => void run('mcp.revoke', { serverId: g.serverId, agentId: g.agentId })}
            >
              {tr('m3aa2ffbe58de')}
            </button>
          </div>
        )}
      </For>
      <form
        class="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!server()) return notify(tr('m89d099e88aef'));
          const r = await run('mcp.oauthstart', {
            serverId: server(),
            name: name(),
            authorizeUrl: authorize(),
            tokenUrl: token(),
            clientId: client(),
            redirectUri: redirect(),
          });
          if (r) setFlow(r);
        }}
      >
        <Field label={tr('m99490207118b')}>
          <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
        </Field>
        <Field label={tr('m91ef8dd96110')}>
          <input
            required
            type="url"
            value={authorize()}
            onInput={(e) => setAuthorize(e.currentTarget.value)}
          />
        </Field>
        <Field label={tr('mf60f44154acb')}>
          <input
            required
            type="url"
            value={token()}
            onInput={(e) => setToken(e.currentTarget.value)}
          />
        </Field>
        <Field label={tr('m9a55909bf7c6')}>
          <input required value={client()} onInput={(e) => setClient(e.currentTarget.value)} />
        </Field>
        <Field label={tr('mab50211c1fe4')}>
          <input
            required
            type="url"
            value={redirect()}
            onInput={(e) => setRedirect(e.currentTarget.value)}
          />
        </Field>
        <button>{tr('m693b54aac9b2')}</button>
      </form>
      <Show when={flow()}>
        <a href={flow().authorizeUrl} target="_blank" rel="noopener noreferrer">
          {tr('m4a6afa1385e3')}
        </a>
        <form
          class="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await run('mcp.oauthfinish', { state: flow().state, code: code() });
            if (r) {
              setFlow(undefined);
              setCode('');
            }
          }}
        >
          <Field label={tr('m1fbed2bb6423')}>
            <input required value={code()} onInput={(e) => setCode(e.currentTarget.value)} />
          </Field>
          <button>{tr('m566624b19976')}</button>
        </form>
      </Show>
      <button onClick={() => void run('mcp.servers')}>{tr('mb7cd0b7648d0')}</button>
      <For each={data().accounts}>
        {(a: any) => (
          <div class="setting-row">
            <span>{a.name}</span>
            <button onClick={() => void run('mcp.accountdelete', { id: a.id })}>
              {tr('m8da3daee4aee')}
              {a.name}
            </button>
          </div>
        )}
      </For>
    </section>
  );
}
