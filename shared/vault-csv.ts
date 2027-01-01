// CSV password import helpers (spec file 00, row 163). Pure: parsing, column detection, preview and
// the mapping to vault login items. Storage is done by the caller through the vault save command.

export const VAULT_CSV_MAX_CHARACTERS = 1000000;
export const VAULT_CSV_MAX_ROWS = 1000;

export type VaultColumnMap = {
  name?: number;
  username?: number;
  secret: number;
  website?: number;
  notes?: number;
};

export type VaultImportItem = {
  kind: 'login';
  name: string;
  username: string;
  website: string;
  secret: string;
  notes: string;
};

/** RFC 4180-style parser: quoted fields, doubled quotes, embedded newlines, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  if (text.length > VAULT_CSV_MAX_CHARACTERS) throw new Error('CSV file is too large');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (quoted) throw new Error('CSV has an unterminated quote');
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

const HEADER_ALIASES: Record<keyof VaultColumnMap, string[]> = {
  name: ['name', 'title'],
  username: ['username', 'login', 'user', 'login_username', 'email'],
  secret: ['password', 'secret', 'login_password'],
  website: ['url', 'website', 'login_uri', 'uri'],
  notes: ['note', 'notes', 'extra'],
};

/** Maps header names to column positions. A password column is required, otherwise nothing maps. */
export function detectVaultColumns(headers: string[]): VaultColumnMap | undefined {
  const normal = headers.map((h) => h.trim().toLowerCase());
  const map: Partial<VaultColumnMap> = {};
  for (const field of Object.keys(HEADER_ALIASES) as (keyof VaultColumnMap)[]) {
    const index = normal.findIndex((h) => HEADER_ALIASES[field].includes(h));
    if (index >= 0) map[field] = index;
  }
  if (map.secret === undefined) return undefined;
  return map as VaultColumnMap;
}

function cell(row: string[], index: number | undefined): string {
  return index === undefined ? '' : String(row[index] ?? '').trim();
}

/** The first rows as they would be imported, for the preview step. Secrets are not included. */
export function previewVaultImport(rows: string[][], map: VaultColumnMap, limit = 5) {
  return rows.slice(0, limit).map((row) => ({
    name: cell(row, map.name),
    username: cell(row, map.username),
    website: cell(row, map.website),
  }));
}

/**
 * Login items for the rows that have a password. Rows without one are skipped and counted.
 * A row with no name takes its website, or 'Imported item'.
 */
export function rowsToVaultItems(rows: string[][], map: VaultColumnMap) {
  if (rows.length > VAULT_CSV_MAX_ROWS) throw new Error('Too many rows in one import');
  const items: VaultImportItem[] = [];
  let skipped = 0;
  for (const row of rows) {
    const secret = cell(row, map.secret);
    if (!secret) {
      skipped++;
      continue;
    }
    const website = cell(row, map.website);
    items.push({
      kind: 'login',
      name: cell(row, map.name) || website || 'Imported item',
      username: cell(row, map.username),
      website,
      secret,
      notes: cell(row, map.notes),
    });
  }
  return { items, skipped };
}
