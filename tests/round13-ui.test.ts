import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { customerView, customerViewCsv, type CustomerRow } from '../shared/customer-view';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { MailService } from '../server/mail';
const rows: CustomerRow[] = [
  {
    id: 'z',
    name: 'Zinnia',
    email: 'z@example.test',
    tags: ['Review'],
    notes: '=unsafe()',
    updatedAt: 20,
  },
  {
    id: 'a',
    name: 'Acorn',
    email: 'a@example.test',
    tags: ['Active'],
    notes: 'A, quoted "note"',
    updatedAt: 10,
  },
];
it('sorts local customers by text or numeric columns without mutating data', () => {
  expect(customerView(rows, 'name', false).map((r) => r.id)).toEqual(['a', 'z']);
  expect(customerView(rows, 'updatedAt', true).map((r) => r.id)).toEqual(['z', 'a']);
  expect(rows[0].id).toBe('z');
});
it('filters selected columns case-insensitively and exports only the visible view', () => {
  const view = customerView(rows, 'name', false, 'tags', 'ACTIVE');
  expect(view.map((r) => r.id)).toEqual(['a']);
  expect(customerViewCsv(view, ['name', 'email']).split('\r\n')).toHaveLength(2);
  expect(customerViewCsv(view, ['name', 'email'])).not.toContain('Zinnia');
});
it('escapes CSV quotes, commas and formula-leading fields', () => {
  expect(customerViewCsv(rows, ['name', 'notes'])).toContain('"\'=unsafe()"');
  expect(customerViewCsv(rows, ['notes'])).toContain('"A, quoted ""note"""');
});
it('pins original connector groups with four messaging, three password and two usable local entries', () => {
  const bytes = readFileSync('config/connections.json');
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(
    readFileSync('config/connections.sha256', 'utf8').trim(),
  );
  const entries = JSON.parse(bytes.toString());
  expect(entries.filter((r: any) => r.group === 'Messaging')).toHaveLength(4);
  expect(entries.filter((r: any) => r.group === 'Password managers')).toHaveLength(3);
  expect(
    entries
      .filter((r: any) => r.state !== 'unavailable')
      .map((r: any) => r.kind)
      .sort(),
  ).toEqual(['command', 'http']);
  expect(new Set(entries.map((r: any) => r.id)).size).toBe(14);
});
it('persists local read state across reopen and invalidates it when the raw message changes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'local-mail-read-'));
  let core = new Core(new Store(dir));
  try {
    const mail = new MailService(core, new Secrets(core.store), {} as any);
    mail.applyLabels({
      id: 'mail-fixture',
      folder: 'INBOX',
      raw: 'A',
      subject: 'Fixture',
      from: 'sender@example.test',
    });
    expect(core.require<any>('mailMessages', 'mail-fixture').unread).toBe(true);
    await core.execute('mail.read', { id: 'mail-fixture', read: true });
    core.store.close();
    core = new Core(new Store(dir));
    const reopened = new MailService(core, new Secrets(core.store), {} as any);
    reopened.applyLabels(core.require('mailMessages', 'mail-fixture'));
    expect(core.require<any>('mailMessages', 'mail-fixture').unread).toBe(false);
    reopened.applyLabels({ ...core.require<any>('mailMessages', 'mail-fixture'), raw: 'Changed' });
    expect(core.require<any>('mailMessages', 'mail-fixture').unread).toBe(true);
    await expect(core.execute('mail.read', { id: 'missing', read: true })).rejects.toThrow();
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
