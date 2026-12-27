// 0.96.7 delta (DLT-COR-03): channel retry cost rule.
// Channel retries run up to 3 times; above 0.25 USD of cost the limit drops to 1 retry.
export const CHANNEL_RETRY_COST_THRESHOLD_USD = 0.25;
export const CHANNEL_RETRY_LIMIT = 3;
export const CHANNEL_RETRY_LIMIT_COSTLY = 1;

export function channelRetryLimit(costUsd: number) {
  return costUsd > CHANNEL_RETRY_COST_THRESHOLD_USD ? CHANNEL_RETRY_LIMIT_COSTLY : CHANNEL_RETRY_LIMIT;
}
