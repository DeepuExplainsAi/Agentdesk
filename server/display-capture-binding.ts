// Spec file 01 row 026: display-capture binding to the target tab's main frame. Pure. No OS picker is ever raised.
export type DisplayCaptureDecision = { action: 'bind-main-frame'; tabId: string } | { action: 'deny' };

export function displayCaptureDecision(input: {
  requestFrameId: string;
  mainFrameId: string;
  tabId: string;
}): DisplayCaptureDecision {
  if (input.requestFrameId === input.mainFrameId) return { action: 'bind-main-frame', tabId: input.tabId };
  return { action: 'deny' };
}
