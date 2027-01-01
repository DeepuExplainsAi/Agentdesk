import { PreferenceFile } from './preference-files';
// 0.96.7 delta (DLT-COR-03): background compaction preparation policy.
// Prepares at 65 percent context fill when enabled (the toggle defaults to off) and halts after
// 2 failed preparations.
export const BACKGROUND_COMPACTION_FILL = 0.65;
export const BACKGROUND_COMPACTION_MAX_FAILED_PREPARES = 2;

export type BackgroundCompactionStep = 'off' | 'wait' | 'prepare' | 'halt';

export function backgroundCompactionStep(input: {
  enabled: boolean;
  fill: number;
  failedPrepares: number;
}): BackgroundCompactionStep {
  if (!input.enabled) return 'off';
  if (input.failedPrepares >= BACKGROUND_COMPACTION_MAX_FAILED_PREPARES) return 'halt';
  return input.fill >= BACKGROUND_COMPACTION_FILL ? 'prepare' : 'wait';
}

// The toggle lives in its own preference file (DLT-PREF-03). Absent means off.
export function backgroundCompactionFromPreferences(dir: string): { enabled: boolean } {
  const saved = new PreferenceFile(dir, 'background-compaction').read();
  return { enabled: saved.enabled === true };
}

// Per-conversation failure count for the background pass (cleared by a successful preparation).
export const backgroundCompactionFailures = new Map<string, number>();

// Fill ratio: estimated history tokens (characters over four) over the history budget in tokens.
export function estimateHistoryFill(history: Array<{ text: string }>, budget: number): number {
  if (!(budget > 0)) return 0;
  const tokens = history.reduce((n, m) => n + Math.ceil((m.text || '').length / 4), 0);
  return tokens / budget;
}

// One background pass. A thrown or false preparation counts as a failure; a success clears the count.
export async function runBackgroundCompactionPass(input: {
  enabled: boolean;
  fill: number;
  failedPrepares: number;
  prepare: () => Promise<boolean>;
}): Promise<{ step: BackgroundCompactionStep; failedPrepares: number }> {
  const step = backgroundCompactionStep(input);
  if (step !== 'prepare') return { step, failedPrepares: input.failedPrepares };
  const ok = await input.prepare().then(
    (v) => v === true,
    () => false,
  );
  return { step, failedPrepares: ok ? 0 : input.failedPrepares + 1 };
}
