// Spec file 04 (AUD-04-010-A): fatal installation corruption behaviour. Pure outcome; the caller writes the notice,
// exits, or shows the desktop dialog. The dialog offers a fresh installer or close, and exits cleanly with code 1.
export const FATAL_CORRUPTION_NOTICE =
  'Fatal: this installation is corrupted. Install a fresh copy from an official installer.';

export function fatalCorruptionOutcome(input: { headless: boolean }): {
  stderr: string;
  exitCode: 1;
  dialog: { buttons: string[]; openDownloadIf: string } | null;
} {
  return {
    stderr: FATAL_CORRUPTION_NOTICE,
    exitCode: 1,
    dialog: input.headless ? null : { buttons: ['Download fresh installer', 'Close'], openDownloadIf: 'Download fresh installer' },
  };
}
