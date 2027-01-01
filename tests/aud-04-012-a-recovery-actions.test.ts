// AUD-04-012-A: recovery window presentation. Fixed 520 x 640 size; six verified actions; Download Previous Version only
// when a distinct prior release exists and the database is not corrupt.
import { describe, it, expect } from 'vitest';
import { RECOVERY_WINDOW, recoveryActions } from '../desktop/recovery-window';

describe('recovery window', () => {
  it('is 520 by 640', () => {
    expect(RECOVERY_WINDOW).toEqual({ width: 520, height: 640 });
  });

  it('shows the five always-present actions in order, without Download Previous Version', () => {
    expect(recoveryActions({ distinctPriorRelease: false, databaseCorrupt: false })).toEqual([
      'Retry Starting Now',
      'Download Latest Release',
      'Export Diagnostic Bundle',
      'Open Data Folder',
      'Quit',
    ]);
  });

  it('adds Download Previous Version when a distinct prior release exists and the database is healthy', () => {
    expect(recoveryActions({ distinctPriorRelease: true, databaseCorrupt: false })).toEqual([
      'Retry Starting Now',
      'Download Previous Version',
      'Download Latest Release',
      'Export Diagnostic Bundle',
      'Open Data Folder',
      'Quit',
    ]);
  });

  it('hides Download Previous Version when the database is corrupt', () => {
    expect(recoveryActions({ distinctPriorRelease: true, databaseCorrupt: true })).not.toContain(
      'Download Previous Version',
    );
  });
});
