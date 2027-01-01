// Spec file 04 row (AUD-04-045-A): a binary whose version check times out is remembered in memory, and later probes
// skip it without spawning. Other failures do not mark the binary. The managed launch that replaces it is AUD-04-044.
export const HUNG_BINARY_MESSAGE = 'Command inspection timed out';

export class HungBinaries {
  private readonly keys = new Set<string>();
  isHung(key: string): boolean {
    return this.keys.has(key);
  }
  mark(key: string): void {
    this.keys.add(key);
  }
  clear(key: string): void {
    this.keys.delete(key);
  }
}

export type ProbeOutcome<T> = { kind: 'skipped' } | { kind: 'done'; value: T } | { kind: 'failed'; error: unknown };

/** Runs a version check unless its binary is already marked hung. Only a timeout marks the binary. */
export async function probeUnlessHung<T>(
  hung: HungBinaries,
  key: string,
  run: () => Promise<T>,
): Promise<ProbeOutcome<T>> {
  if (hung.isHung(key)) return { kind: 'skipped' };
  try {
    return { kind: 'done', value: await run() };
  } catch (error) {
    if (error instanceof Error && error.message === HUNG_BINARY_MESSAGE) hung.mark(key);
    return { kind: 'failed', error };
  }
}
