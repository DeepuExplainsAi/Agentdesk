export type ReleaseRow = {
  actor: string;
  action: string;
  target: string;
  decision: string;
  created_at: number;
};

/** Empty when the rows hold exactly one matching release record; otherwise the named problems. */
export function releaseRowProblems(
  rows: ReleaseRow[],
  expected: { owner: string; provider: string; startedAt: number },
): string[] {
  const releases = rows.filter((row) => row.action === 'runner.lease.released');
  if (releases.length === 0) return ['no release row was written'];
  if (releases.length !== 1) return [`expected exactly one release row, found ${releases.length}`];
  const [row] = releases;
  const problems: string[] = [];
  if (row.actor !== expected.owner)
    problems.push(`actor is ${row.actor}, expected ${expected.owner}`);
  if (row.target !== expected.provider)
    problems.push(`target is ${row.target}, expected ${expected.provider}`);
  if (row.decision !== 'allowed') problems.push(`decision is ${row.decision}, expected allowed`);
  if (!(row.created_at >= expected.startedAt)) problems.push('time is before this run started');
  return problems;
}
