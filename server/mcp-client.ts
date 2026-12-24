import type { Secrets } from './secrets';
import { MCP_STDIO_SHUTDOWN_MS, stopStdioChild } from './mcp-gateway';
import { assertSpawnAllowed, trackProcess } from './safe-mode';
import { spawn } from 'node:child_process';
import { isAbsolute } from 'node:path';
import { mkdirSync } from 'node:fs';
import { z } from 'zod';
import { uid, type Core } from './core';
import { safePath } from './safe-path';
import { childEnvironment } from './child-environment';
import { mcpFailureRecord, writeLogLine } from './structured-log';
import { PublicError, publicMessage } from './public-error';
type ServerConfig = {
  id: string;
  name: string;
  executable: string;
  args: string[];
  enabled: boolean;
};
/** Owner-trusted subprocesses, never model-provided commands. Each invocation is approved. */
export async function mcpExchange(
  server: ServerConfig,
  method: string,
  params: unknown,
  cwd: string,
  timeout = 10000,
  cap = 262144,
  credentials: Record<string, string> = {},
): Promise<any> {
  assertSpawnAllowed();
  if (!isAbsolute(server.executable) || server.executable.includes('\0'))
    throw new PublicError('MCP executable must be an absolute host path');
  return new Promise((resolve, reject) => {
    const child = spawn(server.executable, server.args, {
      cwd,
      shell: false,
      env: { ...childEnvironment(), ...credentials },
      stdio: ['pipe', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    });
    let ended = false,
      buffer = '',
      bytes = 0,
      stage = 'initialize',
      // Set once tools/call is written. A stop after that may already have run the tool, so it is not retried.
      dispatched = false;
    // AUD-01-102: the child gets SIGTERM and a graceful window; the process group is cleared after that.
    const clearGroup = () => {
      try {
        if (process.platform !== 'win32' && child.pid) process.kill(-child.pid, 'SIGKILL');
        else child.kill('SIGKILL');
      } catch {}
    };
    const stop = () => {
      void stopStdioChild(child, MCP_STDIO_SHUTDOWN_MS).finally(clearGroup);
    };
    const finish = (error?: Error, result?: unknown) => {
      if (ended) return;
      ended = true;
      untrack();
      clearTimeout(timer);
      stop();
      if (error) writeLogLine(mcpFailureRecord(error.message));
      error ? reject(error) : resolve(result);
    };
    const untrack = trackProcess(() => finish(new PublicError('Server shutting down')));
    const timer = setTimeout(() => finish(new PublicError('MCP request timed out')), timeout);
    const send = (data: unknown) => {
      if (!ended) child.stdin.write(JSON.stringify(data) + '\n');
    };
    child.on('error', () => finish(new PublicError('MCP executable could not start')));
    child.on('exit', () =>
      finish(Object.assign(new PublicError('MCP process ended before responding'), { dispatched })),
    );
    child.stdin.on('error', () => finish(new PublicError('MCP input pipe closed')));
    child.stderr.on('data', (data) => {
      bytes += data.length;
      if (bytes > cap) finish(new PublicError('MCP output limit exceeded'));
    });
    child.stdout.on('data', (data) => {
      bytes += data.length;
      if (bytes > cap) {
        finish(new PublicError('MCP output limit exceeded'));
        return;
      }
      buffer += data.toString('utf8');
      let newline: number;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        if (!line.trim()) continue;
        let event: any;
        try {
          event = JSON.parse(line);
        } catch {
          finish(new PublicError('Invalid MCP JSON-RPC output'));
          return;
        }
        if (event.jsonrpc !== '2.0') {
          finish(new PublicError('Invalid MCP protocol'));
          return;
        }
        // Ignore notifications, reject server-initiated requests: no implicit sampling/roots/secrets.
        if (event.method) {
          if (event.id !== undefined)
            send({
              jsonrpc: '2.0',
              id: event.id,
              error: { code: -32601, message: 'Client capability unavailable' },
            });
          continue;
        }
        if (event.id !== (stage === 'initialize' ? 1 : 2)) continue;
        if (event.error) {
          finish(new PublicError('MCP server refused the request'));
          return;
        }
        if (stage === 'initialize') {
          if (!event.result?.protocolVersion) {
            finish(new PublicError('MCP initialization failed'));
            return;
          }
          stage = 'call';
          send({ jsonrpc: '2.0', method: 'notifications/initialized' });
          dispatched = true;
          send({ jsonrpc: '2.0', id: 2, method, params });
        } else {
          finish(undefined, event.result);
          return;
        }
      }
    });
    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'AgentDesk', version: '1.0' },
      },
    });
  });
}
const STOPPED_BEFORE_ANSWER = 'MCP process ended before responding';
const RESTARTED_TRACE =
  'The server stopped during the call. AgentDesk restarted it and retried once.';

const toolList = z.object({
  tools: z
    .array(
      z.object({
        name: z.string().max(200),
        description: z.string().max(4000).optional(),
        inputSchema: z.unknown(),
      }),
    )
    .max(100),
});

export function registerMcp(core: Core, secrets?: Secrets) {
  const cwd = (id: string) => {
    const path = safePath(core.store.dir, 'mcp-working', id);
    mkdirSync(path, { recursive: true, mode: 0o700 });
    return path;
  };
  core.handlers.set('mcp.revoke', ({ serverId, agentId }) => {
    core.store.remove('mcpGrants', serverId + '-' + agentId);
    return { ok: true };
  });
  core.handlers.set('mcp.target', ({ serverId, agentId, accountId }) => {
    core.require('mcpServers', serverId);
    core.require('agents', agentId);
    if (accountId && core.require<any>('mcpAccounts', accountId).serverId !== serverId)
      throw new PublicError('Account belongs to another server');
    return core.store.put('mcpTargets', {
      id: serverId + '-' + agentId,
      serverId,
      agentId,
      accountId,
    });
  });
  core.handlers.set('mcp.grant', ({ serverId, agentId, tools }) => {
    core.require('mcpServers', serverId);
    core.require('agents', agentId);
    return core.store.put('mcpGrants', { id: serverId + '-' + agentId, serverId, agentId, tools });
  });
  core.handlers.set('mcp.servers', () => ({
    grants: core.store.all('mcpGrants'),
    targets: core.store.all('mcpTargets'),
    accounts: core.store.all('mcpAccounts'),
    servers: core.store.all('mcpServers'),
    approvals: core.store.all('mcpApprovals'),
  }));
  core.handlers.set('mcp.save', (input) => {
    if (!isAbsolute(input.executable))
      throw new PublicError('Use an absolute executable path; no shell command string');
    const id = input.id || uid('mcp');
    if (input.id) core.require('mcpServers', id);
    return core.store.put('mcpServers', { ...input, id });
  });
  core.handlers.set('mcp.delete', ({ id }) => {
    core.store.remove('mcpServers', id);
    return { ok: true };
  });
  core.handlers.set('mcp.tools', async ({ id }) => {
    const config = core.require<ServerConfig>('mcpServers', id);
    if (!config.enabled) throw new PublicError('MCP server disabled');
    const data = await mcpExchange(config, 'tools/list', {}, cwd(id));
    return toolList.parse(data);
  });
  // Batch 24o item 1: test a server before it is saved. Nothing is stored; the tool names come back.
  core.handlers.set('mcp.probe', async ({ executable, args }) => {
    const config: ServerConfig = { id: 'probe', name: 'probe', executable, args, enabled: true };
    const data = await mcpExchange(config, 'tools/list', {}, cwd('probe'));
    return toolList.parse(data);
  });
  core.handlers.set('mcp.request', async ({ id, tool, args, agentId, accountId }) => {
    if (agentId) {
      core.require('agents', agentId);
      const grant = core.store.get<any>('mcpGrants', id + '-' + agentId);
      if (!grant) throw new PublicError('Agent has no access grant for this MCP server');
    }
    const target = agentId ? core.store.get<any>('mcpTargets', id + '-' + agentId) : undefined;
    if (target?.accountId && accountId && target.accountId !== accountId)
      throw new PublicError('Member account target mismatch');
    const targetAccountId = target?.accountId || null;
    accountId = targetAccountId || accountId;
    if (accountId) {
      const renewal = await core.execute('mcp.renew', { id: accountId });
      if (renewal.outcome === 'sign-in needed')
        throw new PublicError('Account expired or revoked; sign in needed');
      const account = core.require<any>('mcpAccounts', accountId);
      if (
        account.serverId !== id ||
        account.signInNeeded ||
        (account.expiresAt && account.expiresAt <= Date.now())
      )
        throw new PublicError('Account expired or unavailable');
    }
    if (agentId && !core.store.get('mcpGrants', id + '-' + agentId))
      throw new PublicError('Agent grant revoked');
    if (
      ((agentId ? core.store.get<any>('mcpTargets', id + '-' + agentId)?.accountId : undefined) ||
        null) !== targetAccountId
    )
      throw new PublicError('Member account target changed');
    const config = core.require<ServerConfig>('mcpServers', id);
    if (!config.enabled) throw new PublicError('MCP server disabled');
    if (JSON.stringify(args).length > 64000) throw new PublicError('MCP arguments too large');
    const request = core.store.put('mcpApprovals', {
      agentId,
      accountId,
      targetAccountId,
      id: uid('approval'),
      serverId: id,
      tool,
      args,
      status: 'pending',
      createdAt: Date.now(),
    });
    if (agentId && core.store.get<any>('mcpGrants', id + '-' + agentId)?.tools.includes(tool))
      return core.execute('mcp.decide', { id: request.id, approved: true });
    return request;
  });
  core.handlers.set('mcp.decide', async ({ id, approved, always }) => {
    const request = core.require<any>('mcpApprovals', id);
    if (request.status !== 'pending') throw new PublicError('MCP approval already decided');
    if (request.agentId && !core.store.get('mcpGrants', request.serverId + '-' + request.agentId))
      throw new PublicError('Agent grant revoked');
    if (always && !request.agentId)
      throw new PublicError('Always allow requires an explicit agent');
    core.store.put('mcpApprovals', { ...request, status: approved ? 'running' : 'refused' });
    if (!approved) return { ok: true, status: 'refused' };
    let trace: string | undefined;
    try {
      const currentTarget = request.agentId
        ? core.store.get<any>('mcpTargets', request.serverId + '-' + request.agentId)
        : undefined;
      const boundAccount = !request.agentId
        ? null
        : Object.hasOwn(request, 'targetAccountId')
          ? request.targetAccountId
          : request.accountId;
      if ((currentTarget?.accountId || null) !== (boundAccount || null))
        throw new PublicError('Member account target changed');
      if (request.accountId) {
        const renewal = await core.execute('mcp.renew', { id: request.accountId });
        if (renewal.outcome === 'sign-in needed')
          throw new PublicError('Account expired or revoked; sign in needed');
        const account = core.require<any>('mcpAccounts', request.accountId);
        if (
          account.serverId !== request.serverId ||
          account.signInNeeded ||
          (account.expiresAt && account.expiresAt <= Date.now())
        )
          throw new PublicError('Account expired or unavailable');
      }
      if (request.agentId && !core.store.get('mcpGrants', request.serverId + '-' + request.agentId))
        throw new PublicError('Agent grant revoked');
      const renewedTarget = request.agentId
        ? core.store.get<any>('mcpTargets', request.serverId + '-' + request.agentId)
        : undefined;
      if ((renewedTarget?.accountId || null) !== (boundAccount || null))
        throw new PublicError('Member account target changed');
      const config = core.require<ServerConfig>('mcpServers', request.serverId);
      if (!config.enabled) throw new PublicError('MCP server disabled');
      if (always && approved) {
        const key = request.serverId + '-' + request.agentId;
        const grant = core.require<any>('mcpGrants', key);
        core.store.put('mcpGrants', {
          ...grant,
          tools: [...new Set([...grant.tools, request.tool])],
        });
      }
      const exchange = () =>
        mcpExchange(
          config,
          'tools/call',
          { name: request.tool, arguments: request.args },
          cwd(config.id),
          10000,
          262144,
          request.accountId
            ? { MCP_ACCESS_TOKEN: secrets?.get('mcp-account-' + request.accountId) || '' }
            : {},
        );
      let result: unknown;
      try {
        result = await exchange();
      } catch (e) {
        // Batch 24o item 4: only a server that stopped before answering is restarted, and only once.
        // Only a stop before the call was dispatched is retried; a retry after dispatch could run it twice.
        if (publicMessage(e) !== STOPPED_BEFORE_ANSWER || (e as any).dispatched !== false) throw e;
        trace = RESTARTED_TRACE;
        result = await exchange();
      }
      core.store.put('mcpApprovals', {
        ...request,
        status: 'done',
        result,
        ...(trace ? { trace } : {}),
      });
      return result;
    } catch (e) {
      core.store.put('mcpApprovals', {
        ...request,
        status: 'failed',
        error: publicMessage(e),
        ...(trace ? { trace } : {}),
      });
      throw e;
    }
  });
}
