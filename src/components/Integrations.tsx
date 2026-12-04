import { createSignal, For, Show, onMount } from 'solid-js';
import { command, identity, notify, snapshot } from '../api';
import { Modal, Field } from './UI';
export function McpSettings() {
  const [accountsOpen, setAccountsOpen] = createSignal(false),
    [agentId, setAgentId] = createSignal(''),
    [accountId, setAccountId] = createSignal('');
  const [data, setData] = createSignal<any>({ servers: [], approvals: [] });
  const [name, setName] = createSignal(''),
    [executable, setExecutable] = createSignal(''),
    [args, setArgs] = createSignal('[]');
  const [tools, setTools] = createSignal<any>();
  const [argumentsJson, setArgumentsJson] = createSignal('{}');
  const run = async (name: string, input: any = {}) => {
    try {
      const result = await command(name, input);
      setData(await command('mcp.servers'));
      return result;
    } catch (e: any) {
      notify(e.message);
    }
  };
  onMount(() => {
    if (identity()?.role === 'owner') void run('mcp.servers');
  });
  return (
    <section>
      <h2>MCP servers · Host stdio</h2>
      <button onClick={() => setAccountsOpen(true)}>MCP accounts & grants</button>
      <Show when={accountsOpen()}>
        <Modal title="MCP accounts & grants" onClose={() => setAccountsOpen(false)} wide>
          <McpAccounts />
        </Modal>
      </Show>
      <Show
        when={identity()?.role === 'owner'}
        fallback={<p>Only the owner can configure or approve host processes.</p>}
      >
        <div class="notice">
          Only add executables you trust. MCP servers are host processes, not sandboxed plugins. No
          shell command strings. Browser/provider keys are not inherited. Every tool invocation
          requires your approval unless you explicitly persist a revocable agent/tool grant.
        </div>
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
              notify('Arguments must be a JSON array of strings');
            }
          }}
        >
          <label>
            MCP server name
            <input
              required
              maxlength="80"
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </label>
          <label>
            Absolute executable path
            <input
              required
              value={executable()}
              onInput={(e) => setExecutable(e.currentTarget.value)}
            />
          </label>
          <label>
            Arguments JSON array
            <textarea value={args()} onInput={(e) => setArgs(e.currentTarget.value)} />
          </label>
          <button class="primary">Add MCP server</button>
        </form>
        <For each={data().servers}>
          {(server: any) => (
            <div class="settings-group">
              <h3>{server.name}</h3>
              <p>
                {server.executable} · {server.enabled ? 'Enabled' : 'Disabled'}
              </p>
              <button
                class="subtle"
                onClick={async () => {
                  const result = await run('mcp.tools', { id: server.id });
                  if (result) setTools({ ...result, serverId: server.id });
                }}
              >
                List tools for {server.name}
              </button>
              <button
                class="subtle"
                onClick={() => void run('mcp.save', { ...server, enabled: !server.enabled })}
              >
                {server.enabled ? 'Disable' : 'Enable'} {server.name}
              </button>
              <button class="subtle" onClick={() => void run('mcp.delete', { id: server.id })}>
                Remove {server.name}
              </button>
            </div>
          )}
        </For>
        <Show when={tools()}>
          <Field label="MCP calling agent">
            <select value={agentId()} onChange={(e) => setAgentId(e.currentTarget.value)}>
              <option value="">Human single-use approval</option>
              <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
            </select>
          </Field>
          <Field label="MCP account">
            <select value={accountId()} onChange={(e) => setAccountId(e.currentTarget.value)}>
              <option value="">No account</option>
              <For each={data().accounts?.filter((a: any) => a.serverId === tools()?.serverId)}>
                {(a: any) => <option value={a.id}>{a.name}</option>}
              </For>
            </select>
          </Field>
          <label>
            Tool arguments JSON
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
                      notify('Arguments must be valid JSON');
                    }
                  }}
                >
                  Request approval for {tool.name}
                </button>
              </div>
            )}
          </For>
        </Show>
        <h3>Tool approvals</h3>
        <button class="subtle" onClick={() => void run('mcp.servers')}>
          Refresh MCP approvals
        </button>
        <For each={data().approvals}>
          {(request: any) => (
            <div class="settings-group">
              <strong>
                {request.tool} · {request.status}
              </strong>
              <pre>{JSON.stringify(request.args, null, 2)}</pre>
              <Show when={request.status === 'pending'}>
                <Show when={request.agentId}>
                  <button
                    onClick={() =>
                      void run('mcp.decide', { id: request.id, approved: true, always: true })
                    }
                  >
                    Always allow {request.tool} for this agent
                  </button>
                </Show>
                <button
                  class="primary"
                  onClick={() => void run('mcp.decide', { id: request.id, approved: true })}
                >
                  Approve {request.tool}
                </button>
                <button
                  class="subtle"
                  onClick={() => void run('mcp.decide', { id: request.id, approved: false })}
                >
                  Refuse {request.tool}
                </button>
              </Show>
              <Show when={request.result || request.error}>
                <pre>{request.error || JSON.stringify(request.result, null, 2)}</pre>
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
      notify(enabled ? 'Trigger enabled' : 'Trigger disabled');
    } catch (e: any) {
      notify(e.message);
    }
  };
  return (
    <Modal title="Workflow triggers" onClose={props.onClose}>
      <p>
        Server must be running. Scheduled work can call paid providers. Webhooks require a private
        token and unique requestId.
      </p>
      <label>
        Cron expression
        <input value={cron()} onInput={(e) => setCron(e.currentTarget.value)} required />
      </label>
      <label>
        IANA timezone
        <input value={timezone()} onInput={(e) => setTimezone(e.currentTarget.value)} required />
      </label>
      <div class="modal-actions">
        <button class="primary" onClick={() => void save('schedule', true)}>
          Enable schedule
        </button>
        <button class="subtle" onClick={() => void save('schedule', false)}>
          Disable schedule
        </button>
      </div>
      <div class="modal-actions">
        <button class="primary" onClick={() => void save('webhook', true)}>
          Create or rotate webhook token
        </button>
        <button class="subtle" onClick={() => void save('webhook', false)}>
          Disable webhook
        </button>
      </div>
      <Show when={credential()}>
        <label>
          Private webhook credential (shown once)
          <textarea readonly value={credential()} />
        </label>
      </Show>
      <For each={rows()}>
        {(r) => (
          <p>
            {r.kind} · {r.enabled ? 'Enabled' : 'Disabled'}{' '}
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
      <p>
        Owner-only authorization-code + PKCE. Register the redirect URI with your issuer. Tokens are
        encrypted and released only to the selected trusted stdio process. No automatic refresh;
        reconnect expired accounts.
      </p>
      <Field label="Account/grant MCP server">
        <select required value={server()} onChange={(e) => setServer(e.currentTarget.value)}>
          <option value="">Choose server</option>
          <For each={data().servers}>{(s: any) => <option value={s.id}>{s.name}</option>}</For>
        </select>
      </Field>
      <form
        class="form-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!server()) return notify('Choose a server');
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
        <Field label="Grant agent">
          <select required value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">Choose agent</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label="Always-allowed tools (comma separated)">
          <input value={tools()} onInput={(e) => setTools(e.currentTarget.value)} />
        </Field>
        <button>Save agent tool grant</button>
      </form>
      <For each={data().grants}>
        {(g: any) => (
          <div class="setting-row">
            <span>
              {snapshot()?.agents.find((a) => a.id === g.agentId)?.name} ·{' '}
              {g.tools.join(', ') || 'Approval required'}
            </span>
            <button
              onClick={() =>
                void run('mcp.grant', { serverId: g.serverId, agentId: g.agentId, tools: [] })
              }
            >
              Revoke always-allow grant
            </button>
            <button
              onClick={() => void run('mcp.revoke', { serverId: g.serverId, agentId: g.agentId })}
            >
              Revoke server access
            </button>
          </div>
        )}
      </For>
      <form
        class="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!server()) return notify('Choose a server');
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
        <Field label="MCP account name">
          <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
        </Field>
        <Field label="Authorization endpoint">
          <input
            required
            type="url"
            value={authorize()}
            onInput={(e) => setAuthorize(e.currentTarget.value)}
          />
        </Field>
        <Field label="Token endpoint">
          <input
            required
            type="url"
            value={token()}
            onInput={(e) => setToken(e.currentTarget.value)}
          />
        </Field>
        <Field label="OAuth client ID">
          <input required value={client()} onInput={(e) => setClient(e.currentTarget.value)} />
        </Field>
        <Field label="Registered redirect URI">
          <input
            required
            type="url"
            value={redirect()}
            onInput={(e) => setRedirect(e.currentTarget.value)}
          />
        </Field>
        <button>Start MCP sign-in</button>
      </form>
      <Show when={flow()}>
        <a href={flow().authorizeUrl} target="_blank" rel="noopener noreferrer">
          Open authorization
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
          <Field label="Returned authorization code">
            <input required value={code()} onInput={(e) => setCode(e.currentTarget.value)} />
          </Field>
          <button>Exchange authorization code</button>
        </form>
      </Show>
      <button onClick={() => void run('mcp.servers')}>Refresh MCP accounts</button>
      <For each={data().accounts}>
        {(a: any) => (
          <div class="setting-row">
            <span>{a.name}</span>
            <button onClick={() => void run('mcp.accountdelete', { id: a.id })}>
              Remove account {a.name}
            </button>
          </div>
        )}
      </For>
    </section>
  );
}
