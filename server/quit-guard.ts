// Spec file 00 row (AUD-00-039-A) and file 03 (AUD-03-100-A): the quit guard decision. Pure; the desktop shell shows
// the dialog it describes. The wording of the warning and the choice ids are this build's choice.
// Quit Protection Guard mode: "working" (default) asks only while agents work; "always" asks every time; "never"
// never asks.
export type QuitGuard =
  | { ask: false }
  | { ask: true; choices: ['keep-running-in-background', 'quit']; warning: string };

export type QuitProtectionMode = 'working' | 'always' | 'never';
const MODES: readonly QuitProtectionMode[] = ['working', 'always', 'never'];

export function quitGuard(input: { activeAgents: number; mode?: QuitProtectionMode }): QuitGuard {
  const mode = input.mode ?? 'working';
  if (!MODES.includes(mode)) throw new Error('Unknown quit protection mode');
  const ask = mode === 'always' || (mode === 'working' && input.activeAgents > 0);
  if (!ask) return { ask: false };
  return {
    ask: true,
    choices: ['keep-running-in-background', 'quit'],
    warning: 'Quitting now: agents and routines pause until the app starts again.',
  };
}
