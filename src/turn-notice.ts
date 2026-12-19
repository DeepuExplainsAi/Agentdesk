/** The latest failed message: the turn the notice describes. Earlier failures do not decide the notice. */
export function latestFailure<
  T extends { status?: string; createdAt?: number; errorReason?: string },
>(messages: T[]): T | undefined {
  let latest: T | undefined;
  for (const m of messages) {
    if (m.status !== 'error') continue;
    if (!latest || (m.createdAt ?? 0) >= (latest.createdAt ?? 0)) latest = m;
  }
  return latest;
}
