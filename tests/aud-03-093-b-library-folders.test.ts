import { describe, it, expect } from 'vitest';
import {
  folderCreateAllowed,
  placementAllowed,
  fileAllowed,
  siblingNameConflict,
  LIBRARY_FOLDER_LIMITS,
} from '../server/library-folder-limits';

// Spec file 03 row 093: max 500 folders, 80-character names, 5 nesting levels, 20,000 placements, 2,000 files;
// sibling folder names are unique case-insensitively.
describe('AUD-03-093-B library folder limits', () => {
  it('names the limits', () => {
    expect(LIBRARY_FOLDER_LIMITS).toEqual({ folders: 500, nameChars: 80, nestingLevels: 5, placements: 20_000, files: 2_000 });
  });

  it('allows a folder under the count, name and depth limits', () => {
    expect(folderCreateAllowed({ folderCount: 499, depth: 5, nameLength: 80 })).toBe(true);
  });

  it('refuses a 501st folder, a sixth level, or an 81-character name', () => {
    expect(folderCreateAllowed({ folderCount: 500, depth: 1, nameLength: 1 })).toBe(false);
    expect(folderCreateAllowed({ folderCount: 0, depth: 6, nameLength: 1 })).toBe(false);
    expect(folderCreateAllowed({ folderCount: 0, depth: 1, nameLength: 81 })).toBe(false);
  });

  it('caps placements at 20,000 and files at 2,000', () => {
    expect(placementAllowed(19_999)).toBe(true);
    expect(placementAllowed(20_000)).toBe(false);
    expect(fileAllowed(1_999)).toBe(true);
    expect(fileAllowed(2_000)).toBe(false);
  });

  it('treats sibling names as the same regardless of case', () => {
    expect(siblingNameConflict(['Invoices'], 'invoices')).toBe(true);
    expect(siblingNameConflict(['Invoices'], 'Receipts')).toBe(false);
  });
});
