// Spec file 00 row 253 (AUD-00-253-G): repository event producer. Polls the events feed of each watched repository (owner/name)
// through an injected fetch. The first poll of a repository records what exists without dispatching; later polls dispatch each
// new branch push once, in the payload shape that repositoryEvent() accepts. The token is optional.
const REPO_PATTERN = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const SEEN_LIMIT = 1000;

export type RepositoryPollerOptions = {
  repositories: () => string[];
  fetch: typeof fetch;
  dispatch: (payload: { ref: string; after: string; repository: { full_name: string } }) => Promise<void>;
  token?: () => string | undefined;
};

export class RepositoryPoller {
  private seen = new Map<string, Set<string>>();

  constructor(private readonly options: RepositoryPollerOptions) {}

  /** Returns how many new branch pushes were dispatched in this poll. */
  async pollOnce(): Promise<number> {
    let dispatched = 0;
    for (const repository of this.options.repositories()) {
      if (!REPO_PATTERN.test(repository)) throw new Error('Repository must be written as owner/name');
      const events = await this.feed(repository);
      const known = this.seen.get(repository);
      const baseline = known === undefined;
      const ids = known ?? new Set<string>();
      this.seen.set(repository, ids);
      for (const event of events) {
        const id = String(event?.id ?? '');
        if (!id || ids.has(id)) continue;
        ids.add(id);
        if (ids.size > SEEN_LIMIT) ids.delete(ids.values().next().value as string);
        if (baseline || event.type !== 'PushEvent') continue;
        await this.options.dispatch({
          ref: String(event.payload?.ref ?? ''),
          after: String(event.payload?.head ?? ''),
          repository: { full_name: String(event.repo?.name ?? repository) },
        });
        dispatched++;
      }
    }
    return dispatched;
  }

  private async feed(repository: string): Promise<any[]> {
    const headers: Record<string, string> = {
      accept: 'application/vnd.github+json',
      'user-agent': 'agentdesk-repository-poller',
    };
    const token = this.options.token?.();
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await this.options.fetch(`https://api.github.com/repos/${repository}/events`, { headers });
    if (!response.ok) throw new Error(`Repository feed for ${repository} failed with status ${response.status}`);
    const body = (await response.json()) as unknown;
    if (!Array.isArray(body)) throw new Error('Repository feed is not a list');
    return body;
  }
}
