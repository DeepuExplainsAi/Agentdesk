// AUD-01-093-A: community guild bot limits. Pure.
export const GUILD_BOT = {
  historyPages: 3,
  lookbackMs: 7 * 24 * 3_600_000,
  replyCeiling: 2_000,
  replyBuffer: 40,
  maxRedirects: 3,
} as const;

export function historyPagesAllowed(pagesFetched: number): boolean {
  return pagesFetched < GUILD_BOT.historyPages;
}

export function keepHistoryMessage(createdAt: number, now: number): boolean {
  return createdAt >= now - GUILD_BOT.lookbackMs;
}

/** Splits at the last space inside the limit, dropping that space; a word longer than the limit is cut hard. */
export function splitReply(text: string, max = GUILD_BOT.replyCeiling - GUILD_BOT.replyBuffer): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let cut = rest.lastIndexOf(' ', max);
    let skip = 1;
    if (cut <= 0) {
      cut = max;
      skip = 0;
    }
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut + skip);
  }
  out.push(rest);
  return out;
}

export function redirectAllowed(redirectsFollowed: number): boolean {
  return redirectsFollowed < GUILD_BOT.maxRedirects;
}
