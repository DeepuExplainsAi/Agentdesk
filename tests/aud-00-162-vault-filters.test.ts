import { it, expect } from 'vitest';
import {
  filterVaultItems,
  addSavedFilter,
  removeSavedFilter,
  canCopySecret,
  SAVED_FILTER_MAX,
  SAVED_FILTER_NAME_MAX,
} from '../shared/vault-filters';

// Spec file 00, row 162 (Vault Item Create/Edit Modal & Filter Manager). Ruling: vault secret fields are
// masked by default and copying a secret needs an explicit reveal. Filter manager: saved filters.
const items = [
  { id: '1', name: 'Mail', kind: 'login', username: 'ann@x.example', website: 'https://mail.example' },
  { id: '2', name: 'Cloud key', kind: 'apiKey', username: '', website: 'https://api.example' },
  { id: '3', name: 'Visa', kind: 'card', username: '', website: '' },
  { id: '4', name: 'Dana', kind: 'contact', username: '', website: '' },
];

it('filters by kind and by a case-insensitive query over name, username and website', () => {
  expect(filterVaultItems(items, { kind: 'login' }).map((i) => i.id)).toEqual(['1']);
  expect(filterVaultItems(items, { kind: 'all', query: 'MAIL' }).map((i) => i.id)).toEqual(['1']);
  expect(filterVaultItems(items, { kind: 'all', query: 'ann@' }).map((i) => i.id)).toEqual(['1']);
  expect(filterVaultItems(items, { kind: 'card', query: 'visa' }).map((i) => i.id)).toEqual(['3']);
  expect(filterVaultItems(items, { kind: 'all', query: '' })).toHaveLength(4);
});

it('saves a named filter and removes it by id', () => {
  const saved = addSavedFilter([], { name: 'Work logins', kind: 'login', query: 'work' }, 'f1');
  expect(saved).toEqual([{ id: 'f1', name: 'Work logins', kind: 'login', query: 'work' }]);
  expect(removeSavedFilter(saved, 'f1')).toEqual([]);
});

it('refuses duplicate names, names over the limit, and more than the saved-filter maximum', () => {
  const one = addSavedFilter([], { name: 'Work', kind: 'all', query: '' }, 'a');
  expect(() => addSavedFilter(one, { name: 'work', kind: 'all', query: '' }, 'b')).toThrow(/exists/i);
  expect(() =>
    addSavedFilter([], { name: 'n'.repeat(SAVED_FILTER_NAME_MAX + 1), kind: 'all', query: '' }, 'c'),
  ).toThrow(/name/i);
  let list: any[] = [];
  for (let i = 0; i < SAVED_FILTER_MAX; i++)
    list = addSavedFilter(list, { name: 'f' + i, kind: 'all', query: '' }, 'id' + i);
  expect(() => addSavedFilter(list, { name: 'extra', kind: 'all', query: '' }, 'x')).toThrow(/limit/i);
});

it('allows copying a secret only after an explicit reveal', () => {
  expect(canCopySecret({ revealed: false })).toBe(false);
  expect(canCopySecret({ revealed: true })).toBe(true);
});
