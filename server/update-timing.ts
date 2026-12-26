// Spec file 01, section 8.9: updater and minimum-version check timings. Pure.
export const UPDATE_FIRST_CHECK_MS = 12000;
export const UPDATE_INTERVAL_MS = 3600000;
export const UPDATE_CHECK_TIMEOUT_MS = 90000;
export const UPDATE_STALL_MS = 120000;
export const UPDATE_INSTALL_TIMEOUT_MS = 300000;
export const UPDATE_LOG_BYTES = 1024 * 1024;
export const MIN_VERSION_FIRST_MS = 15000;
export const MIN_VERSION_INTERVAL_MS = 6 * 3600000;
export const MIN_VERSION_HTTP_TIMEOUT_MS = 10000;

/** Next application update check. lastCheckAt is null before the first check; launchedAt is the launch time. */
export function nextUpdateCheck(lastCheckAt: number | null, launchedAt: number): number {
  return lastCheckAt === null ? launchedAt + UPDATE_FIRST_CHECK_MS : lastCheckAt + UPDATE_INTERVAL_MS;
}

/** Next minimum-version check. lastCheckAt is null before the first check; bootedAt is the boot time. */
export function nextMinVersionCheck(lastCheckAt: number | null, bootedAt: number): number {
  return lastCheckAt === null ? bootedAt + MIN_VERSION_FIRST_MS : lastCheckAt + MIN_VERSION_INTERVAL_MS;
}
