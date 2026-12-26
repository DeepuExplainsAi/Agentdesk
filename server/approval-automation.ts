// Spec file 03 row 196 (AUD-03-103-A): approval automation, version 3. Deny-all by default; a global turbo toggle approves
// every tool; per-agent auto-approve sets approve the listed tools for that agent only. No version 1 or 2 record exists in
// the repository, so only version 3 is stored and other versions are refused.
import type { Store } from './db';

export const APPROVAL_AUTOMATION_VERSION = 3;

export type ApprovalAutomation = {
  version: number;
  turbo: boolean;
  autoApproveByAgent: Record<string, string[]>;
};

const DEFAULTS: ApprovalAutomation = { version: APPROVAL_AUTOMATION_VERSION, turbo: false, autoApproveByAgent: {} };

export function loadApprovalAutomation(store: Store): ApprovalAutomation {
  const row = store.get<any>('approvalAutomation', 'settings');
  if (!row) return { ...DEFAULTS, autoApproveByAgent: {} };
  if (row.version !== APPROVAL_AUTOMATION_VERSION) throw new Error('Unsupported approval automation version');
  return { version: row.version, turbo: row.turbo === true, autoApproveByAgent: row.autoApproveByAgent ?? {} };
}

export function saveApprovalAutomation(store: Store, settings: ApprovalAutomation): void {
  if (settings.version !== APPROVAL_AUTOMATION_VERSION) throw new Error('Unsupported approval automation version');
  store.put('approvalAutomation', { id: 'settings', ...settings });
}

/** True when the tool needs no prompt for this agent: turbo is on, or the tool is in the agent's set. */
export function isAutoApproved(settings: ApprovalAutomation, agentId: string, tool: string): boolean {
  if (settings.turbo) return true;
  return (settings.autoApproveByAgent[agentId] ?? []).includes(tool);
}
