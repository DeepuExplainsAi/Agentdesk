// AUD-01-092-A: channel workspace driver limits. Pure.
export const CHANNEL_DRIVER = { uploadCapBytes: 100 * 1024 * 1024, backfillPages: 5, pageSize: 200 } as const;

export function uploadAllowed(bytes: number): boolean {
  return bytes <= CHANNEL_DRIVER.uploadCapBytes;
}

export function backfillPagesAllowed(pagesFetched: number): boolean {
  return pagesFetched < CHANNEL_DRIVER.backfillPages;
}
