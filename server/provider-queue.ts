import { PublicError } from './public-error';
type Waiter = { grant: () => void; cancel: () => void };
/** One execution lease per provider. Waiting turns do not spawn a child process. */
export class ProviderQueue {
  private lanes = new Map<string, Waiter[]>();
  acquire(id: string, signal: AbortSignal): Promise<() => void> {
    if (signal.aborted) return Promise.reject(new PublicError('Runner stopped while queued'));
    return new Promise((resolve, reject) => {
      const lane = this.lanes.get(id) || [];
      const waiter: Waiter = {
        grant: () => {
          signal.removeEventListener('abort', waiter.cancel);
          let released = false;
          resolve(() => {
            if (released) return;
            released = true;
            lane.shift();
            if (lane.length) lane[0].grant();
            else this.lanes.delete(id);
          });
        },
        cancel: () => {
          const index = lane.indexOf(waiter);
          if (index < 1) return;
          lane.splice(index, 1);
          signal.removeEventListener('abort', waiter.cancel);
          reject(new PublicError('Runner stopped while queued'));
        },
      };
      lane.push(waiter);
      this.lanes.set(id, lane);
      if (lane.length === 1) waiter.grant();
      else signal.addEventListener('abort', waiter.cancel, { once: true });
    });
  }
}
