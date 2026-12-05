import { uid, type Core } from './core';
import { PublicError } from './public-error';
import { depthSchemas } from '../shared/depth-contracts';
export function parseCsv(csv: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = '',
    quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') {
      if (quoted && csv[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (!cell || quoted) quoted = !quoted;
      else throw new PublicError('Malformed CSV quote');
    } else if (c === ',' && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && csv[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
    if (rows.length > 5000 || cell.length > 32000) throw new PublicError('CSV limits exceeded');
  }
  if (quoted) throw new PublicError('Unclosed CSV quote');
  row.push(cell);
  if (row.some(Boolean)) rows.push(row);
  return rows;
}
const encode = (s: string) =>
  '"' + (/^[=+@\-\t\r]/.test(s) ? "'" + s : s).replaceAll('"', '""') + '"';
export function registerCustomers(core: Core) {
  const store = core.store;
  core.handlers.set('customer.save', (input) => {
    if (input.id) core.require('customers', input.id);
    return store.put('customers', {
      ...input,
      id: input.id || uid('customer'),
      updatedAt: Date.now(),
    });
  });
  core.handlers.set('customer.delete', ({ id }) => {
    core.require('customers', id);
    store.remove('customers', id);
    return { ok: true };
  });
  core.handlers.set('customer.list', ({ query }) =>
    store
      .all<any>('customers')
      .filter((r) =>
        [r.name, r.email, r.notes, ...r.tags].join(' ').toLowerCase().includes(query.toLowerCase()),
      )
      .slice(0, 1000),
  );
  core.handlers.set('customer.csv', ({ csv }) => {
    if (csv === undefined)
      return {
        csv: [
          'name,email,notes,tags',
          ...store
            .all<any>('customers')
            .map((r) => [r.name, r.email, r.notes, r.tags.join(';')].map(encode).join(',')),
        ].join('\r\n'),
      };
    const rows = parseCsv(csv);
    if (rows.shift()?.join(',') !== 'name,email,notes,tags')
      throw new PublicError('CSV header must be name,email,notes,tags');
    const records = rows.map((row) => {
      if (row.length !== 4) throw new PublicError('CSV must have four columns');
      return depthSchemas['customer.save'].parse({
        name: row[0],
        email: row[1],
        notes: row[2],
        tags: row[3].split(';').filter(Boolean),
      });
    });
    store.transaction(() =>
      records.forEach((r) =>
        store.put('customers', { ...r, id: uid('customer'), updatedAt: Date.now() }),
      ),
    );
    return { imported: records.length };
  });
}
