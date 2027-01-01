import { it, expect } from 'vitest';
import { commandSchemas } from '../shared/contracts';

// Spec file 04 section 12 (AUD-04-001-C): hostnames are at most 253 characters.
const mailAdd = (commandSchemas as any)['mail.account.add'];
const mailConfigure = (commandSchemas as any)['mail.configure'];
const host = (n: number) => 'a'.repeat(n);
const account = (h: string) => ({
  email: 'lab@example.test',
  displayName: 'Lab mail',
  imap: { host: h, port: 993, tls: true },
  smtp: { host: 'smtp.example.test', port: 465, tls: true },
  password: 'pw',
});

it('mail account hosts accept up to 253 characters and refuse 254', () => {
  expect(mailAdd.safeParse(account(host(253))).success).toBe(true);
  expect(mailAdd.safeParse(account(host(254))).success).toBe(false);
  const smtpLong = { ...account('imap.example.test'), smtp: { host: host(254), port: 465, tls: true } };
  expect(mailAdd.safeParse(smtpLong).success).toBe(false);
});

it('the mail configure host accepts up to 253 characters and refuses 254', () => {
  const cfg = (h: string) => ({ host: h, imapPort: 993, smtpPort: 465, user: 'lab', password: 'pw' });
  expect(mailConfigure.safeParse(cfg(host(253))).success).toBe(true);
  expect(mailConfigure.safeParse(cfg(host(254))).success).toBe(false);
});
