import { it, expect } from 'vitest';
import { tools, handleRequest } from '../scripts/mcp-protocol';
import { commandSchemas } from '../shared/contracts';
it('exposes every shared command with a real JSON schema', () => {
  expect(tools).toHaveLength(Object.keys(commandSchemas).length);
  for (const t of tools) expect(t.inputSchema.type).toBe('object');
});
it('handles initialize, notifications and invalid methods', async () => {
  const invoke = async () => ({});
  expect(
    ((await handleRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' }, invoke)) as any).result
      .serverInfo.name,
  ).toBe('AgentDesk');
  expect(
    await handleRequest({ jsonrpc: '2.0', method: 'notifications/initialized' }, invoke),
  ).toBeUndefined();
  expect(
    ((await handleRequest({ jsonrpc: '2.0', id: 2, method: 'nope' }, invoke)) as any).error.code,
  ).toBe(-32601);
});
it('routes tools through the same command and reports command errors', async () => {
  let seen = '';
  const r = await handleRequest(
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'agent_create', arguments: { name: 'Ada' } },
    },
    async (command, input) => {
      seen = command;
      return input;
    },
  );
  expect(seen).toBe('agent.create');
  expect((r as any).result.content[0].text).toContain('Ada');
  const bad = await handleRequest(
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'agent_create' } },
    async () => {
      throw new Error('Invalid input');
    },
  );
  expect((bad as any).result.isError).toBe(true);
});
