// Spec file 01 row 207-area (AUD-01-091-C): two media semaphores. Credit media tasks have 4 permits; subscription media tasks
// have 2. Each pool grants permits in arrival order; the pools never share a permit.
export const MEDIA_PERMITS = { credit: 4, subscription: 2 } as const;
export type MediaPool = keyof typeof MEDIA_PERMITS;

type Waiter = (release: () => void) => void;

class Pool {
  private free: number;
  private waiting: Waiter[] = [];
  constructor(readonly size: number) {
    this.free = size;
  }
  acquire(): Promise<() => void> {
    return new Promise((grant) => {
      const give: Waiter = (release) => grant(release);
      if (this.free > 0) {
        this.free--;
        give(this.releaser());
      } else {
        this.waiting.push(give);
      }
    });
  }
  private releaser(): () => void {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const next = this.waiting.shift();
      if (next) next(this.releaser());
      else this.free++;
    };
  }
}

export class MediaSemaphores {
  private pools: Record<MediaPool, Pool> = {
    credit: new Pool(MEDIA_PERMITS.credit),
    subscription: new Pool(MEDIA_PERMITS.subscription),
  };

  acquire(pool: MediaPool): Promise<() => void> {
    return this.pools[pool].acquire();
  }
}
