// Anonymous product numbers. Nothing is stored or sent until the owner opts in.
// The install id is random; accounts are counted by a salted hash that never leaves this machine.
// The only payload that can be sent is { installId, event, day }. No transport is configured here,
// so nothing leaves the machine.
import { createHash, randomUUID } from 'node:crypto';
import type { Store } from './db';

export type AnalyticsPayload = { installId: string; event: 'turn.success'; day: string };

export class Analytics {
  constructor(
    private store: Store,
    private send?: (payload: AnalyticsPayload) => void,
  ) {}
  /** Whether any send transport exists. Without one, nothing can leave this install. */
  transportConfigured(): boolean {
    return !!this.send;
  }
  optedIn(): boolean {
    return this.store.get<any>('analytics', 'consent')?.optIn === true;
  }
  setOptIn(value: boolean) {
    this.store.put('analytics', { id: 'consent', optIn: value, changedAt: Date.now() });
  }
  installId(): string {
    const row = this.store.get<any>('analytics', 'install');
    if (row?.value) return row.value;
    const value = randomUUID();
    this.store.put('analytics', { id: 'install', value });
    return value;
  }
  /** One successful turn by an account. Ignored before opt-in: no record, no send. */
  turnSucceeded(accountId: string) {
    if (!this.optedIn()) return;
    const installId = this.installId();
    const hashed = createHash('sha256')
      .update(installId + '\n' + accountId)
      .digest('hex');
    this.store.put('analyticsAccounts', { id: hashed, firstAt: Date.now() });
    const payload: AnalyticsPayload = {
      installId,
      event: 'turn.success',
      day: new Date().toISOString().slice(0, 10),
    };
    this.send?.(payload);
  }
  /** Accounts with at least one successful turn, each counted once. */
  productNumber(): number {
    return this.store.all('analyticsAccounts').length;
  }
}
