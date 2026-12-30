// Spec file 00 row 224 (AUD-00-224): the off-thread full-text search index behind Global Search.
// The index lives in a worker thread. Each request carries an id; the worker answers with the same id.
import { Worker } from 'node:worker_threads';

function workerMain() {
  const { parentPort, isMainThread, threadId } = require('node:worker_threads') as typeof import('node:worker_threads');
  if (!parentPort) return;
  const docs = new Map<string, Set<string>>();
  const words = (text: unknown) => String(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const drop = (id: string) => {
    docs.delete(id);
  };
  parentPort.on('message', (msg: any) => {
    let result: unknown;
    if (msg.type === 'index') {
      drop(msg.docId);
      docs.set(msg.docId, new Set(words(msg.text)));
      result = true;
    } else if (msg.type === 'remove') {
      drop(msg.docId);
      result = true;
    } else if (msg.type === 'query') {
      const terms = [...new Set(words(msg.text))];
      const hits: string[] = [];
      for (const [id, set] of docs) {
        if (terms.length > 0 && terms.every((term) => [...set].some((w) => w.startsWith(term)))) hits.push(id);
      }
      result = hits.sort().slice(0, msg.limit);
    } else if (msg.type === 'info') {
      result = { isMainThread, threadId };
    }
    parentPort.postMessage({ id: msg.id, result });
  });
}

export class SearchExecutor {
  private readonly worker: Worker;
  private seq = 0;
  private readonly pending = new Map<number, (value: unknown) => void>();

  constructor() {
    this.worker = new Worker(`(${workerMain.toString()})()`, { eval: true });
    this.worker.on('message', (m: { id: number; result: unknown }) => {
      const resolve = this.pending.get(m.id);
      if (resolve) {
        this.pending.delete(m.id);
        resolve(m.result);
      }
    });
  }

  private call<T>(message: Record<string, unknown>): Promise<T> {
    const id = ++this.seq;
    return new Promise<T>((resolve) => {
      this.pending.set(id, resolve as (value: unknown) => void);
      this.worker.postMessage({ ...message, id });
    });
  }

  index(docId: string, text: string): Promise<boolean> {
    return this.call({ type: 'index', docId, text });
  }

  remove(docId: string): Promise<boolean> {
    return this.call({ type: 'remove', docId });
  }

  query(text: string, limit = 50): Promise<string[]> {
    return this.call({ type: 'query', text, limit });
  }

  info(): Promise<{ isMainThread: boolean; threadId: number }> {
    return this.call({ type: 'info' });
  }

  async close(): Promise<void> {
    await this.worker.terminate();
  }
}
