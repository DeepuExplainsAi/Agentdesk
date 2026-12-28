// AUD-00-020-A: decision for the always-on-top preview window. Pure: the Electron window is created by the caller.
export interface PipMirrorInput {
  mainMinimized: boolean;
  previewOpen: boolean;
  activeTabId: string | undefined;
}

export function pipMirrorState(input: PipMirrorInput): { show: boolean; tabId: string | undefined } {
  const show = input.previewOpen && input.mainMinimized && !!input.activeTabId;
  return { show, tabId: show ? input.activeTabId : undefined };
}
