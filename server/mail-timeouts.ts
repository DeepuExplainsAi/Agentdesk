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
