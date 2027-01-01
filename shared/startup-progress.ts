// Startup database validation progress window policy (spec file 00, row 51). The controller decides
// when to show and close the window; the desktop shell supplies the real window through show/close.

export const STARTUP_PROGRESS_WINDOW = { width: 440, height: 220, frame: false } as const;
export const STARTUP_PROGRESS_DELAY_MS = 1000;

export type StartupProgressDeps = {
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
  show: () => void;
  close: () => void;
};

export function startupProgress(deps: StartupProgressDeps) {
  let handle: unknown;
  let shown = false;
  return {
    /** Validation started: show the window only if it is still running after the delay. */
    begin() {
      handle = deps.setTimer(() => {
        shown = true;
        deps.show();
      }, STARTUP_PROGRESS_DELAY_MS);
    },
    /** Validation finished: cancel a pending show, or close the window if it is up. */
    end() {
      if (handle !== undefined) deps.clearTimer(handle);
      handle = undefined;
      if (shown) {
        shown = false;
        deps.close();
      }
    },
  };
}
