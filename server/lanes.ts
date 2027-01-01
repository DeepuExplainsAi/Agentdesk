// Spec file 01, section 7.1: independent execution lanes per agent. Pure.
export type LaneInput =
  | { kind: 'chat' | 'routine' | 'external'; agentId: string }
  | { kind: 'channel' | 'background' | 'workflow'; agentId: string; id?: string };

export function laneFor(input: LaneInput): string {
  switch (input.kind) {
    case 'chat':
    case 'routine':
      return `main:${input.agentId}`;
    case 'external':
      return `external:${input.agentId}`;
    case 'channel':
      if (!input.id) throw new Error('A channel lane needs a channel id');
      return `channel:${input.agentId}:${input.id}`;
    case 'background':
    case 'workflow':
      if (!input.id) throw new Error('A task lane needs a task id');
      return `task:${input.agentId}:${input.id}`;
  }
}
