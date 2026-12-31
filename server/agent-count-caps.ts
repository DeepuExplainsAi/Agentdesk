// AUD-04-003-C: agent count caps. Pure. Skills per agent follow the 0.96.7 delta correction (256).
export const AGENT_COUNT_CAPS = {
  standardList: 100,
  skillsPerAgent: 256,
  memoriesPerAgent: 64,
  memoriesPerChannel: 32,
  sharedTables: 64,
  tableNameMax: 64,
} as const;

export function standardListAllows(count: number): boolean {
  return count <= AGENT_COUNT_CAPS.standardList;
}

export function skillsAllowed(count: number): boolean {
  return count <= AGENT_COUNT_CAPS.skillsPerAgent;
}

export function memoryCountAllowed(count: number, owner: 'agent' | 'channel'): boolean {
  const cap = owner === 'agent' ? AGENT_COUNT_CAPS.memoriesPerAgent : AGENT_COUNT_CAPS.memoriesPerChannel;
  return count <= cap;
}

export function sharedTablesAllowed(count: number): boolean {
  return count <= AGENT_COUNT_CAPS.sharedTables;
}

export function tableNameOk(name: string): boolean {
  return name.length <= AGENT_COUNT_CAPS.tableNameMax;
}

/** AUD-04-003-J: the host-level agent limit. Creation is refused once the host holds this many agents. */
export const HOST_AGENT_CAP = 500;

export function hostAgentCreateAllowed(existingAgents: number): boolean {
  return existingAgents < HOST_AGENT_CAP;
}
