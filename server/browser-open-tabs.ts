// Spec file 03 (AUD-03-096-B): the browser state's open tabs list. Pure projection of open tabs.
// Owner is the agent id (no thread id exists on a tab in this build). A PiP rectangle outside the bounds is dropped.
import { pipRectAllowed } from './browser-bounds';

export type PipRect = { x: number; y: number; width: number; height: number };
export type OpenTabRow = {
  tabId: string;
  profileId: string;
  ownerId: string;
  url: string;
  focused: boolean;
  pip: PipRect | undefined;
};

export function openTabsList(
  tabs: readonly { id: string; agentId: string; url: string; focused: boolean; pip?: PipRect }[],
  keyOf: (agentId: string) => string,
): OpenTabRow[] {
  return tabs.map((tab) => ({
    tabId: tab.id,
    profileId: keyOf(tab.agentId),
    ownerId: tab.agentId,
    url: tab.url,
    focused: tab.focused,
    pip: tab.pip && pipRectAllowed(tab.pip) ? tab.pip : undefined,
  }));
}
