import { it, expect } from 'vitest';
import { MAIL_TIMEOUTS, mailTimedOut } from '../server/mail-timeouts';

// AUD-04-080-A: mail operation deadlines. DNS for autoconfig and MX discovery 5 s; IMAP and SMTP TCP connect and greeting
// 20 s; IMAP command 60 s; SMTP total send budget 90 s; logout 5 s.
it('names the mail timeouts from the spec', () => {
  expect(MAIL_TIMEOUTS).toEqual({
    dnsMs: 5_000,
    connectMs: 20_000,
    imapCommandMs: 60_000,
    smtpSendMs: 90_000,
    logoutMs: 5_000,
  });
});

it('times out an operation once its deadline is reached', () => {
  expect(mailTimedOut('dns', 4_999)).toBe(false);
  expect(mailTimedOut('dns', 5_000)).toBe(true);
  expect(mailTimedOut('connect', 20_000)).toBe(true);
  expect(mailTimedOut('imapCommand', 59_999)).toBe(false);
  expect(mailTimedOut('smtpSend', 90_000)).toBe(true);
  expect(mailTimedOut('logout', 5_000)).toBe(true);
});
