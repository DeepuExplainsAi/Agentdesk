// AUD-01-015-A: per-tab debugger lease counter and frame tracking. Pure: the browser engine attaches the protocol.
export const FRAME_LIMITS = { subFrames: 12, nestingLevels: 8 } as const;

export type DebuggerHold = 'dialog-listener' | 'geolocation' | 'capture';

export class DebuggerLeases {
  private count = 0;
  private holds = new Set<DebuggerHold>();
  // frame id -> parent frame id (root frames point at 'root') and the nesting depth of each frame.
  private parents = new Map<string, string>();
  private depths = new Map<string, number>();

  acquire(): number {
    this.count++;
    return this.count;
  }

  release(_token: number): void {
    if (this.count > 0) this.count--;
  }

  setHold(hold: DebuggerHold, on: boolean): void {
    if (on) this.holds.add(hold);
    else this.holds.delete(hold);
  }

  attached(): boolean {
    return this.count > 0 || this.holds.size > 0;
  }

  addFrame(id: string, parent: string): boolean {
    const parentDepth = parent === 'root' ? 0 : this.depths.get(parent);
    if (parentDepth === undefined) return false;
    const depth = parentDepth + 1;
    if (depth > FRAME_LIMITS.nestingLevels) return false;
    if (this.parents.size >= FRAME_LIMITS.subFrames) return false;
    this.parents.set(id, parent);
    this.depths.set(id, depth);
    return true;
  }

  hasFrame(id: string): boolean {
    return this.parents.has(id);
  }

  // A closed frame prunes its descendants.
  removeFrame(id: string): void {
    if (!this.parents.has(id)) return;
    const doomed = new Set<string>([id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const [child, parent] of this.parents)
        if (!doomed.has(child) && doomed.has(parent)) {
          doomed.add(child);
          grew = true;
        }
    }
    for (const f of doomed) {
      this.parents.delete(f);
      this.depths.delete(f);
    }
  }
}
