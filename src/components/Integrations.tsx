import { createSignal, For, Show, onMount } from 'solid-js';
import { command, identity, notify } from '../api';
import { Modal } from './UI';
export function McpSettings() {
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
      <Show
        when={identity()?.role === 'owner'}
        fallback={<p>Only the owner can configure or approve host processes.</p>}
      >
        <div class="notice">
          Only add executables you trust. MCP servers are host processes, not sandboxed plugins. No
          shell command strings. Browser/provider keys are not inherited. Every tool invocation
          requires your approval.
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
