import { spawn } from 'node:child_process';
import { isAbsolute } from 'node:path';
import { mkdirSync } from 'node:fs';
import { z } from 'zod';
import { uid, type Core } from './core';
import { safePath } from './safe-path';
import { childEnvironment } from './child-environment';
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
): Promise<any> {
  if (!isAbsolute(server.executable) || server.executable.includes('\0'))
    throw new PublicError('MCP executable must be an absolute host path');
  return new Promise((resolve, reject) => {
    const child = spawn(server.executable, server.args, {
      cwd,
      shell: false,
      env: childEnvironment(),
      stdio: ['pipe', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    });
    let ended = false,
      buffer = '',
      bytes = 0,
      stage = 'initialize';
    const stop = () => {
      try {
        if (process.platform !== 'win32' && child.pid) process.kill(-child.pid, 'SIGKILL');
        else child.kill('SIGKILL');
      } catch {}
    };
    const finish = (error?: Error, result?: unknown) => {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      stop();
      error ? reject(error) : resolve(result);
    };
    const timer = setTimeout(() => finish(new PublicError('MCP request timed out')), timeout);
    const send = (data: unknown) => {
      if (!ended) child.stdin.write(JSON.stringify(data) + '\n');
    };
    child.on('error', () => finish(new PublicError('MCP executable could not start')));
    child.on('exit', () => finish(new PublicError('MCP process ended before responding')));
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
export function registerMcp(core: Core) {
  const cwd = (id: string) => {
    const path = safePath(core.store.dir, 'mcp-working', id);
    mkdirSync(path, { recursive: true, mode: 0o700 });
    return path;
  };
  core.handlers.set('mcp.servers', () => ({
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
    return z
      .object({
        tools: z
          .array(
            z.object({
              name: z.string().max(200),
              description: z.string().max(4000).optional(),
              inputSchema: z.unknown(),
            }),
          )
          .max(100),
      })
      .parse(data);
  });
  core.handlers.set('mcp.request', ({ id, tool, args }) => {
    const config = core.require<ServerConfig>('mcpServers', id);
    if (!config.enabled) throw new PublicError('MCP server disabled');
    if (JSON.stringify(args).length > 64000) throw new PublicError('MCP arguments too large');
    return core.store.put('mcpApprovals', {
      id: uid('approval'),
      serverId: id,
      tool,
      args,
      status: 'pending',
      createdAt: Date.now(),
    });
  });
  core.handlers.set('mcp.decide', async ({ id, approved }) => {
    const request = core.require<any>('mcpApprovals', id);
    if (request.status !== 'pending') throw new PublicError('MCP approval already decided');
    core.store.put('mcpApprovals', { ...request, status: approved ? 'running' : 'refused' });
    if (!approved) return { ok: true, status: 'refused' };
    try {
      const config = core.require<ServerConfig>('mcpServers', request.serverId);
      if (!config.enabled) throw new PublicError('MCP server disabled');
      const result = await mcpExchange(
        config,
        'tools/call',
        { name: request.tool, arguments: request.args },
        cwd(config.id),
      );
      core.store.put('mcpApprovals', { ...request, status: 'done', result });
      return result;
    } catch (e) {
      core.store.put('mcpApprovals', { ...request, status: 'failed', error: publicMessage(e) });
      throw e;
    }
  });
}
