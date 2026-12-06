import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { registerCustomers } from '../server/customers';
import { customerColumns, customerViewCsv, type CustomerRow } from '../shared/customer-view';

it('reimports the default visible customer CSV without losing notes or delimiter-containing tags', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'customer-roundtrip-'));
  const core = new Core(new Store(dir));
  registerCustomers(core);
  try {
    const row: CustomerRow = {
      id: 'exported',
      name: 'Walkthrough customer',
      email: 'customer@example.test',
      notes: 'Visible UI note, with "quotes"\nand a newline',
      tags: ['local', 'comma, tag', 'semi;colon'],
      updatedAt: 10,
    };
    const csv = customerViewCsv([row], [...customerColumns]);
    const result = await core.execute('customer.csv', { csv });
    expect(result.imported).toBe(1);
    expect(core.store.all('customers')).toEqual([
      expect.objectContaining({
        name: row.name,
        email: row.email,
        notes: row.notes,
        tags: row.tags,
      }),
    ]);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('imports a selected-column projection with defaults and preserves legacy four-column files', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'customer-projection-'));
  const core = new Core(new Store(dir));
  registerCustomers(core);
  try {
    await core.execute('customer.csv', {
      csv: 'notes,name\r\nOnly selected columns,Projected customer',
    });
    await core.execute('customer.csv', {
      csv: 'name,email,notes,tags\r\nLegacy customer,legacy@example.test,Old format,one;two',
    });
    expect(core.store.all('customers')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Projected customer',
          email: '',
          notes: 'Only selected columns',
          tags: [],
        }),
        expect.objectContaining({ name: 'Legacy customer', tags: ['one', 'two'] }),
      ]),
    );
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('rejects missing, duplicate and unknown headers and validates every row before importing any', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'customer-invalid-'));
  const core = new Core(new Store(dir));
  registerCustomers(core);
  try {
    for (const csv of [
      'notes\r\nMissing name',
      'name,name\r\nOne,Two',
      'name,unexpected\r\nName,Unknown',
      'name,email\r\nGood,good@example.test\r\nBad,not-an-email',
      'name,email\r\nGood,good@example.test\r\nWrong width',
    ]) {
      await expect(core.execute('customer.csv', { csv })).rejects.toThrow();
      expect(core.store.all('customers')).toHaveLength(0);
    }
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
