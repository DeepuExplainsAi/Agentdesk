// Spec file 04 (AUD-04-008, tab clause): browser tabs are capped per profile. Agents on a dedicated profile count alone;
// agents on a shared profile count together. The key function is the browser's contextKey (profile partition).
export function openTabsInSameProfile(
  tabs: readonly { agentId: string }[],
  agentId: string,
  keyOf: (agentId: string) => string,
): number {
  const key = keyOf(agentId);
  return tabs.filter((tab) => keyOf(tab.agentId) === key).length;
}
