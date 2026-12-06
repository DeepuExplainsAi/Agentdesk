export const customerColumns = ['name', 'email', 'tags', 'notes', 'updatedAt'] as const;
export type CustomerColumn = (typeof customerColumns)[number];
export type CustomerRow = {
  id: string;
  name: string;
  email: string;
  tags: string[];
  notes: string;
  updatedAt: number;
};
export function customerValue(row: CustomerRow, column: CustomerColumn) {
  return column === 'tags' ? row.tags.join(', ') : String(row[column]);
}
export function customerView(
  rows: CustomerRow[],
  column: CustomerColumn,
  descending: boolean,
  field?: CustomerColumn,
  query = '',
) {
  const needle = query.trim().toLocaleLowerCase();
  return rows
    .filter((row) => !field || customerValue(row, field).toLocaleLowerCase().includes(needle))
    .slice()
    .sort((a, b) => {
      const order =
        column === 'updatedAt'
          ? a.updatedAt - b.updatedAt
          : customerValue(a, column).localeCompare(customerValue(b, column), undefined, {
              numeric: true,
              sensitivity: 'base',
            });
      return (descending ? -order : order) || a.id.localeCompare(b.id);
    });
}
export function customerViewCsv(rows: CustomerRow[], columns: CustomerColumn[]) {
  const encode = (value: string) =>
    '"' + (/^[=+@\-\t\r]/.test(value) ? "'" + value : value).replaceAll('"', '""') + '"';
  return [
    columns.map((column) => (column === 'tags' ? 'tags_json' : column)).join(','),
    ...rows.map((row) =>
      columns
        .map((column) =>
          encode(column === 'tags' ? JSON.stringify(row.tags) : customerValue(row, column)),
        )
        .join(','),
    ),
  ].join('\r\n');
}
