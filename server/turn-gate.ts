// Spec file 00, row 249: host-wide turn gate. Pure logic (no timers, no I/O).
// Enforces: a host turn limit; one writer per folder; one exclusive browser controller.

export type TurnGateOptions = { maxTurns: number };
export type TurnRequest = { agentId: string; folder?: string; browser?: boolean };
export type TurnTicket = { release: () => void };

export function createTurnGate(options: TurnGateOptions) {
  let active = 0;
  const folders = new Map<string, number>();
  let browserHolder: number | null = null;
  let nextTicket = 1;
  return {
    get active() {
      return active;
    },
    tryEnter(request: TurnRequest): TurnTicket | null {
      if (active >= options.maxTurns) return null;
      const folder = request.folder ? request.folder : null;
      if (folder && folders.has(folder)) return null;
      if (request.browser && browserHolder !== null) return null;
      const ticket = nextTicket++;
      active++;
      if (folder) folders.set(folder, ticket);
      if (request.browser) browserHolder = ticket;
      let released = false;
      return {
        release: () => {
          if (released) return;
          released = true;
          active--;
          if (folder && folders.get(folder) === ticket) folders.delete(folder);
          if (browserHolder === ticket) browserHolder = null;
        },
      };
    },
  };
}
