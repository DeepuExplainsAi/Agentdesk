// Spec file 00 row (AUD-00-039-A): the quit guard decision. Pure; the desktop shell shows the dialog it describes.
// The wording of the warning and the choice ids are this build's choice.
export type QuitGuard =
  | { ask: false }
  | { ask: true; choices: ['keep-running-in-background', 'quit']; warning: string };

export function quitGuard(input: { activeAgents: number }): QuitGuard {
  if (input.activeAgents <= 0) return { ask: false };
  return {
    ask: true,
    choices: ['keep-running-in-background', 'quit'],
    warning: 'Quitting now: agents and routines pause until the app starts again.',
  };
}
