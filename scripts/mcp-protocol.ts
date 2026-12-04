import { z } from 'zod';
import { commandSchemas } from '../shared/contracts';
export const tools = Object.entries(commandSchemas).map(([command, schema]) => ({
  name: command.replaceAll('.', '_'),
  description: `AgentDesk local-owner command: ${command}. Same validated API used by the UI.`,
  inputSchema: z.toJSONSchema(schema, { io: 'input' }),
}));
export const routeTools = [
  {
    name: 'local_http',
    description:
      'Authenticated loopback account/team/session API. Same server authorization; no arbitrary URL or host.',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          enum: [
            '/api/team/list',
            '/api/team/invite',
            '/api/team/update',
            '/api/session',
            '/api/schema',
            '/api/auth/password',
            '/api/auth/logout',
          ],
        },
        method: { type: 'string', enum: ['GET', 'POST'] },
        input: { type: 'object', additionalProperties: true },
      },
      required: ['path'],
    },
  },
];
export async function handleRequest(
  request: any,
  invoke: (command: string, input: unknown) => Promise<unknown>,
) {
  const id = request?.id ?? null;
  const error = (code: number, message: string) => ({
    jsonrpc: '2.0',
    id,
    error: { code, message },
  });
  if (!request || request.jsonrpc !== '2.0' || typeof request.method !== 'string')
    return error(-32600, 'Invalid Request');
  if (request.id === undefined) return undefined;
  let result: unknown;
  switch (request.method) {
    case 'initialize':
      result = {
        protocolVersion: '2025-03-26',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'AgentDesk', version: '0.1.0' },
        instructions:
          'Trusted local-owner workspace. Native/remote integrations are unavailable unless explicitly implemented.',
      };
      break;
    case 'ping':
      result = {};
      break;
    case 'tools/list':
      result = { tools: [...tools, ...routeTools] };
      break;
    case 'tools/call': {
      const tool = [...tools, ...routeTools].find((t) => t.name === request.params?.name);
      if (!tool) return error(-32602, 'Unknown tool');
      try {
        const value = await invoke(
          tool.name === 'local_http' ? 'local.http' : tool.name.replaceAll('_', '.'),
          request.params?.arguments || {},
        );
        result = { content: [{ type: 'text', text: JSON.stringify(value ?? null) }] };
      } catch (e: any) {
        result = {
          isError: true,
          content: [{ type: 'text', text: e.message || 'Command failed' }],
        };
      }
      break;
    }
    default:
      return error(-32601, 'Method not found');
  }
  return { jsonrpc: '2.0', id, result };
}
