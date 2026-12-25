// Spec file 00 row 253 (AUD-00-253-H): the repository watch. It reads the watched repositories and the token from the source
// hosting connector (AUD-03-087) on every tick, polls them with the repository poller (AUD-00-253-G) and offers each new branch
// push to the repository triggers (AUD-00-253-F). With no connector saved there are no repositories and no request.
import type { Store } from './db';
import type { Secrets } from './secrets';
import type { WorkflowTriggers } from './workflow-triggers';
import { accountToken, loadAccount } from './account-connectors';
import { RepositoryPoller } from './repository-poller';

export class RepositoryWatch {
  private poller: RepositoryPoller;

  constructor(
    private readonly options: {
      store: Store;
      secrets: Secrets;
      triggers: WorkflowTriggers;
      fetch: typeof fetch;
    },
  ) {
    this.poller = new RepositoryPoller({
      repositories: () => loadAccount(options.store, 'source-hosting')?.watchRepositories ?? [],
      fetch: options.fetch,
      token: () => accountToken(options.secrets, 'source-hosting')?.accessToken,
      dispatch: (payload) => options.triggers.dispatchRepository(payload),
    });
  }

  /** One poll of every watched repository. Returns how many new branch pushes were offered. */
  tick(): Promise<number> {
    return this.poller.pollOnce();
  }

  /**
   * Polls every intervalMs. The interval is a required input (the spec names none). A failing poll is passed to onError and
   * the timer keeps running. The returned function stops the timer.
   */
  start(intervalMs: number, onError: (message: string) => void): () => void {
    if (!Number.isInteger(intervalMs) || intervalMs < 1) throw new Error('Repository poll interval must be a positive whole number of milliseconds');
    let stopped = false;
    const timer = setInterval(() => {
      if (stopped) return;
      this.tick().catch((error: unknown) => onError(error instanceof Error ? error.message : String(error)));
    }, intervalMs);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }
}
