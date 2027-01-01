// 0.96.7 delta (DLT-FEAT-12): retry policy modes for channel runs. Exactly three.
export const RETRY_POLICY_MODES = ['retry_then_ask_lead', 'retry_then_backup_model', 'wait_for_me'] as const;
export type RetryPolicyMode = (typeof RETRY_POLICY_MODES)[number];

export function isRetryPolicyMode(value: string): value is RetryPolicyMode {
  return (RETRY_POLICY_MODES as readonly string[]).includes(value);
}
