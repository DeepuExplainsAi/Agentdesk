// Vault filters and copy policy (spec file 00, row 162). Pure: the UI decides what to show, these decide the rules.

export const SAVED_FILTER_MAX = 20;
export const SAVED_FILTER_NAME_MAX = 40;

export type VaultKindFilter = 'all' | 'login' | 'apiKey' | 'contact' | 'card';
export type SavedFilter = { id: string; name: string; kind: VaultKindFilter; query: string };
export type VaultFilterItem = { id: string; name: string; kind: string; username: string; website: string };

export function filterVaultItems<T extends VaultFilterItem>(
  items: T[],
  filter: { kind?: VaultKindFilter; query?: string },
): T[] {
  const kind = filter.kind ?? 'all';
  const query = (filter.query ?? '').trim().toLowerCase();
  return items.filter((item) => {
    if (kind !== 'all' && item.kind !== kind) return false;
    if (!query) return true;
    return [item.name, item.username, item.website].some((field) =>
      String(field || '').toLowerCase().includes(query),
    );
  });
}

export function addSavedFilter(
  list: SavedFilter[],
  filter: { name: string; kind: VaultKindFilter; query: string },
  id: string,
): SavedFilter[] {
  const name = filter.name.trim();
  if (!name || name.length > SAVED_FILTER_NAME_MAX)
    throw new Error(`Filter name must be 1 to ${SAVED_FILTER_NAME_MAX} characters`);
  if (list.some((saved) => saved.name.toLowerCase() === name.toLowerCase()))
    throw new Error('A filter with this name already exists');
  if (list.length >= SAVED_FILTER_MAX) throw new Error('Saved filter limit reached');
  return [...list, { id, name, kind: filter.kind, query: filter.query.trim() }];
}

export function removeSavedFilter(list: SavedFilter[], id: string): SavedFilter[] {
  return list.filter((saved) => saved.id !== id);
}

/** A secret may be copied only while it is revealed on screen. Masked is the default. */
export function canCopySecret(state: { revealed: boolean }): boolean {
  return state.revealed === true;
}
