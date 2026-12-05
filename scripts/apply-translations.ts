import { readFileSync, writeFileSync } from 'node:fs';
/** Reviewed authored translations, matched to exact English messages while retaining JSX boundary whitespace. */
const lines = readFileSync('scripts/locale-translations.tsv', 'utf8')
  .trimEnd()
  .split('\n')
  .slice(1);
const rows = new Map<string, string[]>();
for (const [index, line] of lines.entries()) {
  const parts = line.split('\t');
  if (parts.length !== 4 || parts.some((p) => !p))
    throw Error('Invalid translation row ' + (index + 2));
  if (rows.has(parts[0])) throw Error('Duplicate translation: ' + parts[0]);
  rows.set(parts[0], parts.slice(1));
}
const english: Record<string, string> = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
for (const [column, locale] of ['hi', 'es', 'de'].entries()) {
  const path = `src/locales/${locale}.json`,
    catalog = JSON.parse(readFileSync(path, 'utf8'));
  let updated = 0;
  for (const [key, value] of Object.entries(english)) {
    const row = rows.get(value.trim());
    if (!row) continue;
    catalog[key] =
      (value.match(/^\s*/)?.[0] || '') + row[column] + (value.match(/\s*$/)?.[0] || '');
    updated++;
  }
  writeFileSync(path, JSON.stringify(catalog, null, 2) + '\n');
  console.log(locale + ': ' + updated + ' reviewed message translations applied');
}
