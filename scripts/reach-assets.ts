import { readFileSync, writeFileSync } from 'node:fs';
import { iconPng } from '../desktop/icon';
for (const size of [192, 512]) writeFileSync(`public/app-${size}.png`, iconPng(size));

writeFileSync('desktop/assets/icon.png', iconPng());

// Generated original extension assets share the one authored token/catalog source.
writeFileSync('extension/theme.css', readFileSync('src/tokens.css'));
const catalogs = Object.fromEntries(
  ['en', 'hi', 'es', 'de'].map((locale) => {
    const rows = JSON.parse(readFileSync(`src/locales/${locale}.json`, 'utf8'));
    return [
      locale,
      Object.fromEntries(Object.entries(rows).filter(([key]) => key.startsWith('r11'))),
    ];
  }),
);
writeFileSync(
  'extension/locales.js',
  'globalThis.companionCatalogs = ' + JSON.stringify(catalogs) + ';\n',
);
