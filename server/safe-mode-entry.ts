// Spec file 01 row 10 (AUD-01-069-B): which surface a start enters. Three consecutive boot failures (the threshold in
// start-attempts) or a newer database enter the recovery surface: the safe-mode listener when headless, the recovery
// window on desktop. Pure: the caller reads the counters and the halt state.
import { START_ATTEMPTS_THRESHOLD } from './start-attempts';

export function safeModeEntryAction(input: {
  headless: boolean;
  consecutiveBootFailures: number;
  newerDatabase: boolean;
}): 'safe-mode' | 'recovery-window' | 'normal' {
  const recovery = input.consecutiveBootFailures >= START_ATTEMPTS_THRESHOLD || input.newerDatabase;
  if (!recovery) return 'normal';
  return input.headless ? 'safe-mode' : 'recovery-window';
}
