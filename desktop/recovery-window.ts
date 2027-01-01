// Spec file 04 (AUD-04-012-A): recovery window presentation rules. The window is a fixed 520 x 640 sandbox; the action
// list is static and verified. Download Previous Version appears only when a distinct prior release exists and the
// database is not corrupt. The window itself (and its Content Security Policy) is the live desktop part.
export const RECOVERY_WINDOW = { width: 520, height: 640 } as const;

export function recoveryActions(input: { distinctPriorRelease: boolean; databaseCorrupt: boolean }): string[] {
  const actions = ['Retry Starting Now'];
  if (input.distinctPriorRelease && !input.databaseCorrupt) actions.push('Download Previous Version');
  actions.push('Download Latest Release', 'Export Diagnostic Bundle', 'Open Data Folder', 'Quit');
  return actions;
}
