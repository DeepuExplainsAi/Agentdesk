// A skipped containment test is expected only when its title names a platform other than the host's.
const named = { linux: /linux/i, darwin: /macos|darwin|mac os/i, win32: /windows|win32/i };
export function namesOtherPlatform(title, host) {
  return Object.entries(named).some(([platform, pattern]) => platform !== host && pattern.test(title));
}
export function unexpectedSkips(titles, host) {
  return titles.filter((title) => !namesOtherPlatform(title, host));
}
