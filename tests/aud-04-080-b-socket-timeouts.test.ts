import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MAIL_TIMEOUTS } from '../server/mail-timeouts';

// AUD-04-080-B: IMAP and SMTP sockets enforce the 20,000 ms connection deadline (TCP and greeting). The socket
// timers in server/mail.ts use that constant, not a literal 10,000.
const source = readFileSync(join(process.cwd(), 'server', 'mail.ts'), 'utf8');

it('the connection deadline is 20,000 ms', () => {
  expect(MAIL_TIMEOUTS.connectMs).toBe(20_000);
});

it('mail sockets use the connection deadline and no literal 10,000 timer remains', () => {
  expect(source).not.toMatch(/setTimeout\(10000\)/);
  expect(source).toMatch(/import \{[^}]*\bMAIL_TIMEOUTS\b[^}]*\} from '\.\/mail-timeouts';/);
  const uses = source.match(/setTimeout\(MAIL_TIMEOUTS\.connectMs\)/g) ?? [];
  expect(uses.length).toBe(2);
});
