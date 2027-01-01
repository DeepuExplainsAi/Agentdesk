// AUD-04-080-C: the IMAP command budget (60 s) and the SMTP send budget (90 s) bound the operations. withDeadline rejects
// when an operation outlives its budget.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { withDeadline, MAIL_TIMEOUTS } from '../server/mail-timeouts';

describe('withDeadline', () => {
  it('resolves with the operation result inside the budget', async () => {
    await expect(withDeadline(Promise.resolve('ok'), 1000, 'late')).resolves.toBe('ok');
  });

  it('rejects when the operation outlives its budget', async () => {
    await expect(withDeadline(new Promise(() => {}), 20, 'Mail server timed out')).rejects.toThrow(
      'Mail server timed out',
    );
  });
});

describe('mail operation budgets are wired', () => {
  const src = readFileSync(join(process.cwd(), 'server/mail.ts'), 'utf8');

  it('bounds each IMAP command by the 60 s budget', () => {
    expect(MAIL_TIMEOUTS.imapCommandMs).toBe(60_000);
    expect(src).toMatch(/withDeadline\([\s\S]*?MAIL_TIMEOUTS\.imapCommandMs/);
  });

  it('bounds the SMTP send by the 90 s budget', () => {
    expect(MAIL_TIMEOUTS.smtpSendMs).toBe(90_000);
    expect(src).toMatch(/withDeadline\([\s\S]*?MAIL_TIMEOUTS\.smtpSendMs/);
  });
});
