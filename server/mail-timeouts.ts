// AUD-04-080-A: mail operation deadlines. Pure.
export const MAIL_TIMEOUTS = {
  dnsMs: 5_000,
  connectMs: 20_000,
  imapCommandMs: 60_000,
  smtpSendMs: 90_000,
  logoutMs: 5_000,
} as const;

export type MailOperation = keyof typeof MAIL_TIMEOUTS;

export function mailTimedOut(operation: 'dns' | 'connect' | 'imapCommand' | 'smtpSend' | 'logout', elapsedMs: number): boolean {
  const limit: Record<typeof operation, number> = {
    dns: MAIL_TIMEOUTS.dnsMs,
    connect: MAIL_TIMEOUTS.connectMs,
    imapCommand: MAIL_TIMEOUTS.imapCommandMs,
    smtpSend: MAIL_TIMEOUTS.smtpSendMs,
    logout: MAIL_TIMEOUTS.logoutMs,
  };
  return elapsedMs >= limit[operation];
}

/** AUD-04-080-C: rejects with `message` when the operation does not settle inside the budget. Clears its timer. */
export function withDeadline<T>(operation: Promise<T>, budgetMs: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), budgetMs);
  });
  return Promise.race([operation, expired]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}
