import { uid, type Core } from './core';
import { PublicError } from './public-error';
import { depthSchemas } from '../shared/depth-contracts';
import { customerColumns } from '../shared/customer-view';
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
    const header = rows
      .shift()
      ?.map((column, index) => (index === 0 ? column.replace(/^\uFEFF/, '') : column).trim());
    // The UI exports the selected view, not the legacy fixed four-column API
    // shape. Accept known projections (the UI always keeps Name selected), but
    // never silently ignore an unknown/duplicate header or a ragged row.
    if (
      !header?.includes('name') ||
      new Set(header).size !== header.length ||
      header.some((column) => !(customerColumns as readonly string[]).includes(column))
    )
      throw new PublicError('CSV needs a name column and unique known customer columns');
    const records = rows.map((row) => {
      if (row.length !== header.length) throw new PublicError('CSV row does not match its header');
      const fields = Object.fromEntries(header.map((column, index) => [column, row[index]]));
      const tagCell = fields.tags || '';
      let tags: unknown = tagCell.split(';').filter(Boolean);
      // Current view exports use JSON arrays so commas/semicolons within one
      // tag survive. Continue accepting legacy semicolon-separated tag cells.
      if (tagCell.startsWith('[')) {
        try {
          const parsed: unknown = JSON.parse(tagCell);
          if (Array.isArray(parsed)) tags = parsed;
        } catch {
          /* A non-JSON legacy tag is still ordinary text. */
        }
      }
      // Imports create new local records; exported updatedAt is display metadata,
      // not permission to overwrite the fresh timestamp or inject arbitrary keys.
      return depthSchemas['customer.save'].parse({
        name: fields.name,
        email: fields.email,
        notes: fields.notes,
        tags,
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
