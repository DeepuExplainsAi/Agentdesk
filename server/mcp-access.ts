// Spec file 03 (MCP Access policy) for AUD-01-102: per-server default level, agent subset list, role overrides. Pure.
// Rule: the agent subset list applies first (a listed-out agent is denied); then a role override wins over the default.
import type { Role } from './auth';

export type McpAccessLevel = 'use' | 'none';

export type McpServerAccess = {
  defaultLevel: McpAccessLevel;
  /** When set, only these agent ids may use the server. Null means every agent is in scope. */
  agentIds: string[] | null;
  roleOverrides: Partial<Record<Role, McpAccessLevel>>;
};

export function mcpServerAllowed(
  access: McpServerAccess,
  input: { role: Role; agentId: string },
): boolean {
  if (access.agentIds && !access.agentIds.includes(input.agentId)) return false;
  const level = access.roleOverrides[input.role] ?? access.defaultLevel;
  return level === 'use';
}
