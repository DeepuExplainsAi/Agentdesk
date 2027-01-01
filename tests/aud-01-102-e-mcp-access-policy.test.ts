import { it, expect } from 'vitest';
import { mcpServerAllowed, type McpServerAccess } from '../server/mcp-access';

// Spec file 03 (MCP Access policy): per-server default level (use / none), agent subset list, role overrides.
// Rule (task_plan.md): the agent subset list applies first; then a role override wins over the default level.
const open: McpServerAccess = { defaultLevel: 'use', agentIds: null, roleOverrides: {} };

it('allows every role and agent when the default level is use and no subset or override is set', () => {
  expect(mcpServerAllowed(open, { role: 'member', agentId: 'a1' })).toBe(true);
  expect(mcpServerAllowed(open, { role: 'read-only', agentId: 'a2' })).toBe(true);
});

it('denies every role when the default level is none and no override is set', () => {
  const closed: McpServerAccess = { defaultLevel: 'none', agentIds: null, roleOverrides: {} };
  expect(mcpServerAllowed(closed, { role: 'owner', agentId: 'a1' })).toBe(false);
});

it('lets a role override to use open a server whose default is none, for that role only', () => {
  const access: McpServerAccess = {
    defaultLevel: 'none',
    agentIds: null,
    roleOverrides: { admin: 'use' },
  };
  expect(mcpServerAllowed(access, { role: 'admin', agentId: 'a1' })).toBe(true);
  expect(mcpServerAllowed(access, { role: 'member', agentId: 'a1' })).toBe(false);
});

it('lets a role override to none close a server whose default is use, for that role only', () => {
  const access: McpServerAccess = {
    defaultLevel: 'use',
    agentIds: null,
    roleOverrides: { 'read-only': 'none' },
  };
  expect(mcpServerAllowed(access, { role: 'read-only', agentId: 'a1' })).toBe(false);
  expect(mcpServerAllowed(access, { role: 'member', agentId: 'a1' })).toBe(true);
});

it('limits use to the agent subset list when one is set, even with the default level use', () => {
  const access: McpServerAccess = { defaultLevel: 'use', agentIds: ['a1'], roleOverrides: {} };
  expect(mcpServerAllowed(access, { role: 'owner', agentId: 'a1' })).toBe(true);
  expect(mcpServerAllowed(access, { role: 'owner', agentId: 'a2' })).toBe(false);
});
