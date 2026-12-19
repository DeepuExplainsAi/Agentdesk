// Spec file 00 row 151 (AUD-01-049): request-id multiplexing between the coordinator and a utility child. Pure.
export const CHILD_OPS = ['spawn', 'stdin', 'stdin-end', 'release-output', 'kill'] as const;
export type ChildOp = (typeof CHILD_OPS)[number];

export type ChildFrame =
  | { type: 'ready' }
  | { type: 'response'; id: string; payload: unknown }
  | { type: 'chunk'; stream: 'stdout' | 'stderr'; data: string };

export type ReceiveResult = 'ready' | 'matched' | 'unknown' | 'chunk';

export class ChildProtocol {
  private isReady = false;
  private nextId = 1;
  private readonly pending = new Set<string>();
  onResponse: (id: string, payload: unknown) => void = () => undefined;
  onChunk: (stream: 'stdout' | 'stderr', data: string) => void = () => undefined;

  request(op: string, payload: unknown): { id: string; frame: { op: ChildOp; id: string; payload: unknown } } {
    if (!this.isReady) throw new Error('Child has not sent its ready handshake');
    if (!(CHILD_OPS as readonly string[]).includes(op)) throw new Error('Unknown child operation');
    const id = 'r' + this.nextId++;
    this.pending.add(id);
    return { id, frame: { op: op as ChildOp, id, payload } };
  }

  receive(frame: ChildFrame): ReceiveResult {
    if (frame.type === 'ready') {
      this.isReady = true;
      return 'ready';
    }
    if (frame.type === 'chunk') {
      this.onChunk(frame.stream, frame.data);
      return 'chunk';
    }
    if (!this.pending.has(frame.id)) return 'unknown';
    this.pending.delete(frame.id);
    this.onResponse(frame.id, frame.payload);
    return 'matched';
  }
}
