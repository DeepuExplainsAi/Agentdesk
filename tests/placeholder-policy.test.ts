import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const registeredPlaceholderKeys = new Set([
  // J–N environment boundaries; anchored rows in GAPS.md and disabled UI controls.
  'r16ProviderUnavailable',
  'r16ProviderModelSwitchBoundary',
  'r16LessonThumbnailBoundary',
  'r16TransferBoundary',
  'r16ImportLocalHelp',
  'r16ImportUnavailable',
  'r16VaultKeyBoundary',
  'r16VaultKeyFile',
  // Dashboard widgets remain disabled until pack 8; see GAPS.md.
  'r16DashboardBoundary',
  // Disabled canvas tools have explicit gap rows and cannot be activated.
  'r16WorkflowPenSoon',
  'r16WorkflowShapeSoon',
  'md8daba395c47',
  'm05001861a703',
  'm10b8e8d388c7',
  'md40bce8e2246',
  'm335e09cd289e',
  'm4e269a9c31bd',
  'm4f7d64017689',
  'm74ec76751d20',
  'md80d014d4bea',
  'm1d027327b729',
  'm81925dff90ac',
  'm995d3a11a2ee',
  'me867c0205680',
  'ma943af8a2af6',
  'm566d3659a906',
  'm7c8eedf0a1b8',
  'm46b3d54741d1',
]);
const future = new RegExp('coming' + '[ -]soon|Demnächst|Próximamente|जल्द उपलब्ध', 'i');
const walk = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(directory + '/' + entry.name) : [directory + '/' + entry.name],
  );
it('allows future-placeholder wording only for explicitly registered disabled features in every shipped language', () => {
  for (const locale of ['en', 'hi', 'es', 'de']) {
    const catalog = JSON.parse(readFileSync('src/locales/' + locale + '.json', 'utf8'));
    const unexpected = Object.entries(catalog).filter(
      ([key, value]) => future.test(value as string) && !registeredPlaceholderKeys.has(key),
    );
    expect(unexpected, locale).toEqual([]);
  }
});
it('keeps noncommercial runtime code free of future promises and does not reuse the commercial badge in native settings', () => {
  const unexpected: string[] = [];
  for (const file of [...walk('src'), ...walk('server'), ...walk('shared')].filter(
    (file) => /\.(tsx?|json)$/.test(file) && !file.startsWith('src/locales/'),
  )) {
    for (const [index, line] of readFileSync(file, 'utf8').split('\n').entries()) {
      if (
        future.test(line) &&
        !(file === 'src/components/ServerPricing.tsx' && /<option/.test(line))
      )
        unexpected.push(file + ':' + (index + 1));
    }
  }
  expect(unexpected).toEqual([]);
  for (const file of ['Settings', 'NativeSettings'])
    expect(readFileSync('src/components/' + file + '.tsx', 'utf8')).not.toContain(
      "tr('m4f7d64017689')",
    );
});

it('keeps planned canvas tools disabled, individually named and documented', () => {
  const source = readFileSync('src/components/Workflows.tsx', 'utf8');
  for (const key of ['r16WorkflowPenSoon', 'r16WorkflowShapeSoon']) {
    expect(source).toMatch(
      new RegExp("<button[^>]*disabled[^>]*>\\s*\\{tr\\('" + key + "'\\)\\}\\s*</button>"),
    );
  }
  const gaps = readFileSync('GAPS.md', 'utf8');
  expect(gaps).toContain('Freehand drawing');
  expect(gaps).toContain('Shape nodes');
});

it('keeps Dashboard widget creation disabled with an explicit tool boundary and gap', () => {
  const source = readFileSync('src/components/Dashboard.tsx', 'utf8');
  expect(source).toMatch(/<button[^>]*disabled[^>]*>/);
  expect(source).toContain("tr('r16DashboardBoundary')");
  expect(readFileSync('GAPS.md', 'utf8')).toContain(
    'Persisted agent/user chart, number and note widgets',
  );
});
