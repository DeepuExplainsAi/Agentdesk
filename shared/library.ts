export type LibraryFile = {
  messageId: string;
  index: number;
  name: string;
  size: number;
  agentId: string | null;
  createdAt: number;
  updatedAt: number;
  folder: string;
  url: string;
  kind: string;
  source: 'user' | 'assistant' | 'system';
};
export const unfiledFolder = '__unfiled__';
export const libraryRecentWindowMs = 7 * 86400000;
/** Sorting never mutates the retained server response. Stable identity breaks ties. */
export function visibleLibraryFiles(
  rows: LibraryFile[],
  query: string,
  sort: 'name' | 'updated',
  locale = 'en',
) {
  const search = query.trim().toLocaleLowerCase(locale);
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  return rows
    .filter((row) =>
      `${row.name}\n${row.folder}\n${row.kind}`.toLocaleLowerCase(locale).includes(search),
    )
    .sort((a, b) => {
      const primary =
        sort === 'name' ? collator.compare(a.name, b.name) : b.updatedAt - a.updatedAt;
      return primary || a.messageId.localeCompare(b.messageId) || a.index - b.index;
    });
}
