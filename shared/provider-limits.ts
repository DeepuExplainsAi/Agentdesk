export type ReportedLimit = {
  remaining: number;
  total: number;
  reportedAt: number;
  resetAt?: number;
};
export function remainingShare(limit: ReportedLimit | undefined, now = Date.now()) {
  if (
    !limit ||
    !Number.isFinite(limit.total) ||
    limit.total <= 0 ||
    !Number.isFinite(limit.remaining) ||
    limit.remaining < 0 ||
    limit.remaining > limit.total ||
    !Number.isFinite(limit.reportedAt) ||
    now - limit.reportedAt > 300000 ||
    limit.reportedAt > now + 1000 ||
    (limit.resetAt !== undefined && (!Number.isFinite(limit.resetAt) || limit.resetAt <= now))
  )
    return undefined;
  return limit.remaining / limit.total;
}
export function limitFromHeaders(headers: Headers, now = Date.now()): ReportedLimit | undefined {
  const total = headers.get('x-ratelimit-limit-requests'),
    remaining = headers.get('x-ratelimit-remaining-requests');
  if (total === null || remaining === null || !total.trim() || !remaining.trim()) return undefined;
  const limit = { total: Number(total), remaining: Number(remaining), reportedAt: now };
  return remainingShare(limit, now) === undefined ? undefined : limit;
}
